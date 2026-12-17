// Load the actual bundle in a separate host. Do not link Gestalt's processor here.
#include <juce_audio_processors_headless/juce_audio_processors_headless.h>
#include <cmath>
#include <iostream>

int main(int argc, char** argv)
{
    if (argc != 2) return 1;
    juce::ScopedJuceInitialiser_GUI events;
    juce::VST3PluginFormatHeadless format;
    juce::OwnedArray<juce::PluginDescription> types;
    format.findAllTypesForFile(types, juce::String::fromUTF8(argv[1]));
    if (types.size() != 1) { std::cerr << "Unexpected VST3 class count " << types.size(); return 2; }
    juce::String error;
    auto effect = format.createInstanceFromDescription(*types[0], 48000., 128, error);
    if (!effect) { std::cerr << error; return 3; }
    if (effect->getParameters().size() < 34) return 4;
    juce::AudioProcessorParameter* trem=nullptr;
    juce::AudioProcessorParameter* slice=nullptr;
    for(auto* p:effect->getParameters()){
        if(p->getName(64)=="Tremolo Sync")trem=p;
        if(p->getName(64)=="Stutter Sync")slice=p;
    }
    if(!trem||!slice||trem->getValue()!=0||slice->getValue()!=0)return 8;
    trem->setValueNotifyingHost(.4f);
    slice->setValueNotifyingHost(.8f);
    juce::MemoryBlock state;
    effect->getStateInformation(state);
    if (state.isEmpty()) return 5;
    trem->setValueNotifyingHost(0);
    slice->setValueNotifyingHost(0);
    effect->setStateInformation(state.getData(), int(state.getSize()));
    if(std::abs(trem->getValue()-.4f)>.001f||std::abs(slice->getValue()-.8f)>.001f)return 9;
    std::cout << "VST3 host loaded " << effect->getName() << " / "
              << effect->getParameters().size() << " parameters / " << state.getSize() << " bytes of state\n";
    for (int block : {64,128,512})
    {
        effect->setPlayConfigDetails(2, 2, 48000., block);
        effect->prepareToPlay(48000., block);
        juce::AudioBuffer<float> buffer(2, block);
        juce::MidiBuffer empty;
        float level = 0;
        for (int i=0; i<100; ++i)
        {
            buffer.clear();
            if (!i) buffer.setSample(0,0,.25f);
            effect->processBlock(buffer,empty);
            for(int ch=0; ch<2; ++ch) for(int n=0;n<block;++n){
                const float x=buffer.getSample(ch,n);
                if (!std::isfinite(x) || std::abs(x)>2.f) return 6;
                level+=std::abs(x);
            }
        }
        effect->releaseResources();
        if (level < .001f) return 7;
        std::cout << "PASS stereo at 48 kHz, " << block << " samples\n";
    }
}
