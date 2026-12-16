#pragma once
#include <juce_audio_processors/juce_audio_processors.h>
#include <iterator>
#include "Engine.h"
#include "Bridge.h"

namespace gestalt {
using State=juce::AudioProcessorValueTreeState;
inline constexpr const char* ids[]={"reverb","tremolo","phaser","cutoff","decay","tremRate","phaseRate","resonance",
    "reverbTone","tremShape","phaseFeedback","filterHigh","drive","driveGain","driveTone","delay","delayTime","delayFeedback",
    "chorus","chorusDepth","chorusRate","stutter","sliceLength","sliceGate","reverbOn","tremoloOn","phaserOn","filterOn","driveOn","delayOn","chorusOn","stutterOn"};
inline constexpr const char* names[]={"Reverb Mix","Tremolo Depth","Phaser Mix","Filter Cutoff","Decay","Tremolo Rate","Phaser Rate","Filter Peak Q",
    "Reverb Tone","Tremolo Shape","Phaser Feedback","Filter High Pass","Drive Mix","Drive Gain","Drive Tone","Delay Mix","Delay Time","Delay Feedback",
    "Chorus Mix","Chorus Depth","Chorus Rate","Stutter Mix","Stutter Length","Stutter Gate","Reverb Enabled","Tremolo Enabled","Phaser Enabled","Filter Enabled","Drive Enabled","Delay Enabled","Chorus Enabled","Stutter Enabled"};
static_assert(std::size(ids)==initial.size() && std::size(names)==initial.size());
inline juce::String display(int i,float v){
    if(i==3){const float hz=80.f*std::pow(250.f,v);return hz>=1000?juce::String(hz/1000,1)+" kHz":juce::String(hz,0)+" Hz";}
    if(i==4)return juce::String(.5f+4.5f*v,1)+" s";
    if(i==5)return juce::String(.5f+11.5f*v,1)+" Hz";
    if(i==6)return juce::String(.05f+3.95f*v,2)+" Hz";
    if(i==7)return juce::String(.55f*std::pow(14.f,v),2)+" Q";
    if(i==13)return juce::String(24.f*v,1)+" dB";
    if(i==16)return juce::String(35.f*std::pow(28.f,v),1)+" ms";
    if(i==19)return juce::String(1.f+10.f*v,1)+" ms";
    if(i==20)return juce::String(.08f+2.92f*v,2)+" Hz";
    if(i==22)return juce::String(30.f*std::pow(20.f,v),1)+" ms";
    if(i==23)return juce::String(10.f+90.f*v,1)+"%";
    return juce::String(juce::roundToInt(100*v))+"%";
}
class Processor final : public juce::AudioProcessor,private juce::Timer {
    static State::ParameterLayout layout(){
        State::ParameterLayout result;
        // Keep the original host indices and AU version hints for all v0.4 parameters.
        for(int slot=0;slot<32;++slot){
            const int i=slot<8?slot:slot<12?slot+16:slot<28?slot-4:slot;
            const juce::ParameterID id(ids[i],slot<12?1:2);
            if(i<24){
                const auto attrs=juce::AudioParameterFloatAttributes()
                    .withStringFromValueFunction([i](float v,int){return display(i,v);})
                    .withValueFromStringFunction([i](const juce::String& s){
                        float v=s.getFloatValue();
                        if(i==3)v=std::log(std::max(80.f,v*(s.containsIgnoreCase("k")?1000.f:1.f))/80.f)/std::log(250.f);
                        else if(i==4)v=(v-.5f)/4.5f;
                        else if(i==5)v=(v-.5f)/11.5f;
                        else if(i==6)v=(v-.05f)/3.95f;
                        else if(i==7)v=std::log(std::max(.55f,v)/.55f)/std::log(14.f);
                        else if(i==13)v/=24.f;
                        else if(i==16)v=std::log(std::max(35.f,v)/35.f)/std::log(28.f);
                        else if(i==19)v=(v-1.f)/10.f;
                        else if(i==20)v=(v-.08f)/2.92f;
                        else if(i==22)v=std::log(std::max(30.f,v)/30.f)/std::log(20.f);
                        else if(i==23)v=(v-10.f)/90.f;
                        else v/=100.f;
                        return std::clamp(v,0.f,1.f);
                    });
                result.add(std::make_unique<juce::AudioParameterFloat>(id,names[i],juce::NormalisableRange<float>(0,1),initial[(size_t)i],attrs));
            }else result.add(std::make_unique<juce::AudioParameterBool>(id,names[i],true));
        }
        return result;
    }
    Engine dsp;
    std::array<std::atomic<float>*,32> raw{};
    std::array<bool,32> touching{};
    std::unique_ptr<Bridge> bridge;
    void release(int i){
        if(touching[(size_t)i]){state.getParameter(ids[i])->endChangeGesture();touching[(size_t)i]=false;}
    }
    void stopHeldSlice(){
        // A live trigger must not leave an infinite loop if the controller vanishes.
        if(touching[21])state.getParameter(ids[21])->setValueNotifyingHost(0.f);
    }
    void timerCallback() override {
        const auto f=bridge->snapshot();
        const bool fresh=f.live()&&!isNonRealtime();
        if(!fresh&&!isNonRealtime())stopHeldSlice();
        for(int i=0;i<32;++i){
            const int value=f.values[(size_t)i];
            if(!fresh||value<0){release(i);continue;}
            auto* param=state.getParameter(ids[i]);
            float next=i<24?float(value)*.0001f:float(value);
            if(!touching[(size_t)i]&&std::abs(param->getValue()-next)>.00005f){
                param->beginChangeGesture();touching[(size_t)i]=true;
            }
            if(touching[(size_t)i]&&std::abs(param->getValue()-next)>.00005f)param->setValueNotifyingHost(next);
        }
    }
public:
    State state{*this,nullptr,"Gestalt",layout()};
    Processor():AudioProcessor(BusesProperties().withInput("Input",juce::AudioChannelSet::stereo(),true)
        .withOutput("Output",juce::AudioChannelSet::stereo(),true)){
        for(int i=0;i<32;++i)raw[(size_t)i]=state.getRawParameterValue(ids[i]);
    }
    ~Processor() override { disconnect(); }
    juce::String open(){
        if(!bridge)bridge=std::make_unique<Bridge>();
        auto url=bridge->open();
        if(url.isNotEmpty())startTimerHz(60);
        return url;
    }
    void disconnect(){
        stopTimer();
        stopHeldSlice();
        for(int i=0;i<32;++i)release(i);
        bridge.reset();
    }
    bool listening() const {return bridge!=nullptr;}
    Frame snapshot(){return bridge?bridge->snapshot():Frame{};}
    bool controlled(int i) const {return touching[(size_t)i];}
    Params values() const noexcept {
        Params p{};
        for(size_t i=0;i<32;++i)p[i]=raw[i]->load(std::memory_order_relaxed);
        return p;
    }
    bool isBusesLayoutSupported(const BusesLayout& b) const override {
        auto out=b.getMainOutputChannelSet();
        return (out==juce::AudioChannelSet::mono()||out==juce::AudioChannelSet::stereo())&&b.getMainInputChannelSet()==out;
    }
    void prepareToPlay(double sr,int) override {dsp.prepare(sr,values());}
    void releaseResources() override {}
    void processBlock(juce::AudioBuffer<float>& b,juce::MidiBuffer&) override{
        juce::ScopedNoDenormals guard;
        if(b.getNumChannels()==0)return;
        dsp.render(b.getWritePointer(0),b.getNumChannels()>1?b.getWritePointer(1):nullptr,b.getNumSamples(),values());
    }
    void getStateInformation(juce::MemoryBlock& block) override {
        if(auto xml=state.copyState().createXml())copyXmlToBinary(*xml,block);
    }
    void setStateInformation(const void* d,int len) override {
        auto xml=getXmlFromBinary(d,len);
        if(xml&&xml->hasTagName("Gestalt"))state.replaceState(juce::ValueTree::fromXml(*xml));
    }
    const juce::String getName() const override{return "Gestalt";}
    bool acceptsMidi() const override{return false;}
    bool producesMidi() const override{return false;}
    bool isMidiEffect() const override{return false;}
    double getTailLengthSeconds() const override{return 20.;}
    int getNumPrograms() override{return 1;}
    int getCurrentProgram() override{return 0;}
    void setCurrentProgram(int) override{}
    const juce::String getProgramName(int) override{return {};}
    void changeProgramName(int,const juce::String&) override{}
    bool hasEditor() const override{return true;}
    juce::AudioProcessorEditor* createEditor() override;
};
}
