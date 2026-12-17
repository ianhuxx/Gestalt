#include "Processor.h"
#include <juce_gui_basics/juce_gui_basics.h>

namespace gestalt {
using namespace juce;
const Colour orange(0xffe8b76d), paper(0xfff4f3ed), quiet(0xffa8aaae), panel(0xff191a1e), rule(0xff37383e);
const Colour accent[] = { Colour(0xffb2a3ff),Colour(0xffffac69),Colour(0xff8fc6ff),Colour(0xffb9db84),
                          Colour(0xffff825e),Colour(0xfff5c983),Colour(0xff73d8c4),Colour(0xffff88a9) };
struct Skin final : LookAndFeel_V4 {
    Skin(){
        setColour(TextButton::buttonColourId,Colour(0xff25272b));
        setColour(TextButton::buttonOnColourId,orange);
        setColour(TextButton::textColourOnId,Colours::black);
        setColour(TextButton::textColourOffId,paper);
        setColour(ComboBox::outlineColourId,rule);
        setColour(Slider::trackColourId,orange);
        setColour(Slider::thumbColourId,paper);
        setColour(Slider::backgroundColourId,rule);
    }
    void drawButtonBackground(Graphics& g,Button& b,const Colour& base,bool hover,bool down) override {
        auto box=b.getLocalBounds().toFloat().reduced(.6f);
        auto tone=down?base.darker(.18f):hover?base.brighter(.15f):base;
        g.setColour(tone);g.fillRoundedRectangle(box,3.f);
        g.setColour(Colours::white.withAlpha(hover?.35f:.11f));g.drawRoundedRectangle(box,3.f,1.f);
    }
    void drawRotarySlider(Graphics& g,int x,int y,int width,int height,float position,float a,float b,Slider& s) override {
        const float r=.48f*float(jmin(width,height)),cx=float(x)+float(width)*.5f,cy=float(y)+float(height)*.5f;
        const float angle=a+position*(b-a);
        const auto color=s.findColour(Slider::rotarySliderFillColourId);
        auto radial=[&](float t,float from,float to,float lineWidth){
            const float dx=r*std::sin(t),dy=-r*std::cos(t);
            g.drawLine(cx+from*dx,cy+from*dy,cx+to*dx,cy+to*dy,lineWidth);
        };
        for(int i=0;i<=40;++i){
            g.setColour(i%5==0?quiet:rule.brighter(.15f));
            radial(a+(b-a)*float(i)/40.f,i%5==0?.9f:.946f,1.f,1.f);
        }
        auto ring=[&](float to,Colour col){
            Path p;p.addCentredArc(cx,cy,.83f*r,.83f*r,0,a,to,true);
            g.setColour(col);g.strokePath(p,PathStrokeType(2.2f,PathStrokeType::curved,PathStrokeType::rounded));
        };
        ring(b,rule);ring(angle,color);
        auto disc=[&](float ratio,float offset){
            float size=r*ratio;g.fillEllipse(cx-size,cy-size+offset,2*size,2*size);
        };
        g.setColour(Colour(0x99000000));disc(.77f,2.f);
        g.setGradientFill(ColourGradient(Colour(0xff45484c),cx,cy-r,Colour(0xff0e0f12),cx,cy+r,false));disc(.76f,0.f);
        g.setColour(Colour(0x9906090a));
        for(int i=0;i<88;++i)radial(MathConstants<float>::twoPi*float(i)/88.f,.67f,.756f,.9f);
        g.setColour(Colour(0xff0a0b0d));disc(.67f,0.f);
        g.setGradientFill(ColourGradient(Colour(0xff56585a),cx-.15f*r,cy-.78f*r,Colour(0xff18191b),cx+.13f*r,cy+.54f*r,false));disc(.635f,0.f);
        g.setColour(paper);radial(angle,.29f,.67f,2.7f);
    }
};
class Editor final : public AudioProcessorEditor,private Timer {
    Processor& proc;
    Skin skin;
    TextButton launch{"Open controller"},stop{"Release"};
    static constexpr int parameter[8][3]={{0,4,8},{1,5,9},{2,6,10},{3,7,11},{12,13,14},{15,16,17},{18,19,20},{21,22,23}};
    static constexpr int order[]={4,3,2,6,1,7,5,0};
    static constexpr const char* title[]={"Reverb","Tremolo","Phaser","Filter","Drive","Delay","Chorus","Stutter"};
    std::array<Slider,11> dials;
    std::array<TextButton,8> gates,tabs;
    std::array<std::unique_ptr<State::SliderAttachment>,11> sa;
    std::array<std::unique_ptr<State::ButtonAttachment>,8> ba;
    ComboBox pulseGrid,sliceGrid;
    std::unique_ptr<State::ComboBoxAttachment> pulseBinding,sliceBinding;
    float lastBpm=0;
    int lastPulse=-1,lastSlice=-1;
    int selected=3;
    String readout(int i,float value) const {
        if(i==5||i==22){
            const auto seconds=beatSeconds(proc.bpm(),proc.syncMode(i==22));
            if(seconds>0)return i==5?String(1.f/seconds,2)+" Hz":String(std::clamp(seconds,.03f,1.f)*1000,1)+" ms";
        }
        return display(i,value);
    }
    int indexFor(size_t slot) const {
        return slot<8?parameter[order[slot]][0]:parameter[selected][slot-8];
    }
    void attach(size_t slot){
        sa[slot].reset();
        auto& s=dials[slot];
        const int id=indexFor(slot);
        s.setName(names[id]);
        s.setColour(Slider::rotarySliderFillColourId,accent[slot<8?order[slot]:selected]);
        sa[slot]=std::make_unique<State::SliderAttachment>(proc.state,ids[id],s);
        s.setDoubleClickReturnValue(true,initial[size_t(id)]);
        s.setEnabled(!proc.controlled(id));
    }
    void showModule(int module){
        selected=module;
        pulseGrid.setVisible(module==1);sliceGrid.setVisible(module==7);
        for(size_t j=0;j<8;++j)tabs[j].setToggleState(order[j]==selected,dontSendNotification);
        for(size_t j=8;j<11;++j)attach(j);
        repaint();
    }
    // Normalized diagrams. They use parameter values and never sample the audio thread.
    void diagram(Graphics& g,const Params& v) const {
        const auto* ix=parameter[selected];
        const float a=v[ix[0]],b=v[ix[1]],c=v[ix[2]],tau=MathConstants<float>::twoPi;
        g.setColour(Colour(0xff101214));g.fillRoundedRectangle(43,270,235,45,3);
        g.setColour(Colour(0x19ffffff));
        for(int i=1;i<12;++i)g.drawVerticalLine(44+i*19,273,312);
        g.drawHorizontalLine(292,45,275);
        Path trace;
        for(int i=0;i<=224;++i){
            const float x=i/224.f;
            float y=0;
            switch(selected){
                case 0:y=a*std::exp(-13.816f*x/(.5f+4.5f*b))*(.7f+.3f*std::sin(x*(78+c*167)));break;
                case 1:{
                    const auto unit=beatSeconds(proc.bpm(),proc.syncMode(false));
                    const float w=std::sin(tau*x*(unit>0?1.f/unit:.5f+11.5f*b));
                    y=1.f-a*(.5f+.5f*(w+c*(std::tanh(6*w)-w)));break;
                }
                case 2:y=.5f+.44f*a*std::sin(6*(.5f+.5f*std::sin(tau*x*(.05f+3.95f*b)))+x*14)*(1-.6f*c);break;
                case 3:{
                    const float r=std::pow(250.f,x-a),k=1.f/(.55f*std::pow(14.f,b));
                    const float m=std::abs(1-c-c*r*r)/std::hypot(1-r*r,k*r);
                    const float w=std::min(1.f,30*(1-a)+c);
                    y=(36+20*std::log10(std::max(.0001f,1-w+w*m)))/54.f;break;
                }
                case 4:y=.5f+.5f*((1-a)*(2*x-1)+a*std::tanh((2*x-1)*std::pow(10.f,1.2f*b))*(.65f+.35f*c));break;
                case 5:{
                    const float t=x*2/(.035f*std::pow(28.f,b));
                    y=t<.06f?1.f:a*std::pow(.88f*c,std::max(0.f,std::floor(t)-1))*std::exp(-30*std::fmod(t,1.f));break;
                }
                case 6:y=.5f+a*(.045f+.43f*b)*std::sin(tau*x*(.08f+2.92f*c));break;
                default:{
                    const auto unit=beatSeconds(proc.bpm(),proc.syncMode(true));
                    const float u=std::fmod(x/(unit>0?std::clamp(unit,.03f,1.f):.03f*std::pow(20.f,b)),1.f);
                    y=.12f+.76f*a*(u<.1f+.9f*c?std::min(1.f,u*40):0.f);break;
                }
            }
            const float py=310.f-36.f*std::clamp(y,0.f,1.f);
            if(!i)trace.startNewSubPath(48.f,py);else trace.lineTo(48.f+float(i),py);
        }
        g.setColour(v[24+selected]>.5f?accent[selected]:quiet);g.strokePath(trace,PathStrokeType(1.45f));
    }
    Frame frame;
    bool fresh=false,failed=false,driven=false;
    Params last{};
    void timerCallback() override {
        auto f=proc.snapshot();
        auto v=proc.values();
        bool drive=false;
        for(int i=0;i<32;++i)drive|=proc.controlled(i);
        const int pulse=proc.syncMode(false),slice=proc.syncMode(true);
        for(size_t i=0;i<11;++i){
            const int id=indexFor(i);
            dials[i].setEnabled(!proc.controlled(id)&&!(id==5&&pulse)&&!(id==22&&slice));
        }
        if(lastBpm!=proc.bpm()||lastPulse!=pulse||lastSlice!=slice){
            lastBpm=proc.bpm();lastPulse=pulse;lastSlice=slice;repaint();
        }
        for(size_t i=0;i<8;++i)gates[i].setEnabled(!proc.controlled(24+order[i]));
        if(f.live()!=fresh||f.values!=frame.values||last!=v||drive!=driven){
            frame=f;fresh=f.live();last=v;driven=drive;repaint();
        }
        stop.setEnabled(proc.listening());
    }
public:
    explicit Editor(Processor& p):AudioProcessorEditor(p),proc(p){
        setLookAndFeel(&skin);
        addAndMakeVisible(launch);addAndMakeVisible(stop);
        launch.setColour(TextButton::buttonColourId,orange);launch.setColour(TextButton::textColourOffId,Colours::black);
        launch.onClick=[this]{
            auto url=proc.open();
            failed=url.isEmpty()||!URL(url).launchInDefaultBrowser();
            if(failed)proc.disconnect();
            repaint();
        };
        stop.onClick=[this]{proc.disconnect();failed=false;repaint();};
        for(size_t i=0;i<11;++i){
            auto& s=dials[i];addAndMakeVisible(s);
            s.setSliderStyle(Slider::RotaryHorizontalVerticalDrag);
            s.setTextBoxStyle(Slider::NoTextBox,false,0,0);
            if(i<8)attach(i);
        }
        for(size_t i=0;i<8;++i){
            auto& b=gates[i];addAndMakeVisible(b);
            const int m=order[i];
            b.setClickingTogglesState(true);b.setButtonText(String::charToString(0x25cf));b.setName(names[24+m]);
            b.setColour(TextButton::buttonOnColourId,Colour(0xff202225));
            b.setColour(TextButton::textColourOnId,accent[m]);
            b.setColour(TextButton::textColourOffId,Colour(0xff707378));
            ba[i]=std::make_unique<State::ButtonAttachment>(p.state,ids[24+m],b);
            auto& tab=tabs[i];addAndMakeVisible(tab);tab.setButtonText(title[m]);
            tab.setColour(TextButton::buttonOnColourId,accent[m]);
            tab.onClick=[this,m]{showModule(m);};
        }
        for(auto* menu:{&pulseGrid,&sliceGrid}){
            addChildComponent(*menu);
            menu->addItemList(StringArray{"Free","1/4","1/8","1/8 T","1/16","1/32"},1);
            menu->setColour(ComboBox::backgroundColourId,Colour(0xff121416));
            menu->setColour(ComboBox::textColourId,orange);
        }
        pulseGrid.setName("Tremolo Sync");sliceGrid.setName("Stutter Sync");
        pulseBinding=std::make_unique<State::ComboBoxAttachment>(p.state,"tremDivision",pulseGrid);
        sliceBinding=std::make_unique<State::ComboBoxAttachment>(p.state,"sliceDivision",sliceGrid);
        showModule(3);
        setResizable(true,true);
        if(auto* limits=getConstrainer())limits->setFixedAspectRatio(920.0/574.0);
        setResizeLimits(736,459,1656,1033);
        setSize(920,574);timerCallback();startTimerHz(20);
    }
    ~Editor() override {stopTimer();setLookAndFeel(nullptr);}
    void resized() override {
        const auto scaling=AffineTransform::scale(float(getWidth())/920.f,float(getHeight())/574.f);
        for(auto* child:getChildren())if(dynamic_cast<Slider*>(child)||dynamic_cast<TextButton*>(child))child->setTransform(scaling);
        for(auto* menu:{&pulseGrid,&sliceGrid}){menu->setTransform(scaling);menu->setBounds(175,318,103,26);}
        launch.setBounds(734,16,165,32);stop.setBounds(624,16,96,32);
        for(int i=0;i<8;++i){
            const int x=20+110*i;
            tabs[size_t(i)].setBounds(x+3,373,73,25);
            gates[size_t(i)].setBounds(x+77,373,29,25);
            dials[size_t(i)].setBounds(x+9,406,90,90);
        }
        for(int i=0;i<3;++i)dials[size_t(8+i)].setBounds(338+i*194,211,118,118);
    }
    void paint(Graphics& g) override {
        g.addTransform(AffineTransform::scale(float(getWidth())/920.f,float(getHeight())/574.f));
        g.fillAll(Colour(0xff0c0d0f));
        auto label=[&](String s,int x,int y,int w,int h,float size,Colour col=paper,Justification align=Justification::centredLeft){
            g.setColour(col);g.setFont(Font(FontOptions(size)));
            g.drawText(s,x,y,w,h,align,true);
        };
        const Colour steel(0xffc4c3be),ink(0xff171819);
        g.setGradientFill(ColourGradient(Colour(0xffe6e4dc),0,0,steel,0,64,false));g.fillRect(0,0,920,64);
        g.setColour(ink);g.setFont(Font(FontOptions(35.f,Font::bold|Font::italic)));
        g.drawText("Gestalt",23,6,154,49,Justification::centredLeft);
        label("G E S T U R E     F X",167,14,175,35,13,ink);
        label(driven?"GESTURE WRITE":fresh?"MONITOR":"HOST CONTROL",423,14,177,35,14,ink,Justification::centredRight);
        const auto metric=[&](int i){return fresh?frame.values[size_t(32+i)]:-1;};
        const int span=metric(0);
        g.setColour(panel);g.fillRect(20,78,880,96);
        label("S P A N",350,86,220,18,12,quiet,Justification::centred);
        label(span<0?"--":String(roundToInt(float(span)*.01f))+"%",350,100,220,60,43,paper,Justification::centred);
        for(int j=0;j<2;++j){
            const int x=j?620:43,tw=metric(1+j),op=metric(3+j);
            label(j?"R    /    TWIST":"L    /    TWIST",x,86,130,21,14,quiet);
            label(tw<0?"--":String(roundToInt(.018f*float(tw)-90))+String::charToString(0xb0),x+150,86,103,21,19,paper,Justification::centredRight);
            for(int k=0;k<=50;++k){
                g.setColour(tw>=0&&std::abs(k*200-tw)<=100?orange:Colour(0xff62646a));
                g.fillRect(x+5*k,112,2,k%5==0?10:4);
            }
            label("OPEN",x,128,110,20,13,quiet);
            label(op<0?"--":String(roundToInt(.01f*float(op)))+"%",x+133,128,120,20,16,paper,Justification::centredRight);
            g.setColour(rule);g.fillRect(x,154,253,3);
            if(op>0){g.setColour(orange);g.fillRect(x,154,op*253/10000,3);}
        }
        const auto v=proc.values();
        g.setGradientFill(ColourGradient(Colour(0xff292b2e),20,184,panel,20,357,false));
        g.fillRect(20,184,880,174);
        label("S I G N A L    /    F X",45,195,225,20,12,accent[selected]);
        label(title[selected],43,216,232,46,40);
        diagram(g,v);
        if(selected==7||selected==1){
            const int mode=proc.syncMode(selected==7);
            label(mode?String(proc.bpm(),1)+" BPM":"Tempo sync",45,319,125,24,14,quiet);
        }else label("Double-click a dial to reset",45,319,243,22,14,quiet);
        for(int j=0;j<3;++j){
            const int i=parameter[selected][j],x=300+194*j;
            label(names[i],x,194,194,23,16,paper,Justification::centred);
            label(readout(i,v[size_t(i)]),x,321,194,25,18,accent[selected],Justification::centred);
        }
        for(int j=0;j<8;++j){
            const int i=indexFor(size_t(j)),x=20+j*110;
            if(j>0){g.setColour(rule);g.fillRect(x,411,1,100);}
            label(display(i,v[size_t(i)]),x,495,110,24,16,proc.controlled(i)?orange:paper,Justification::centred);
        }
        g.setColour(rule);g.fillRect(20,531,880,1);
        label(failed?"Controller unavailable. Check local network access and your default browser.":
              driven?"Release before playing back DAW automation.":
              "Select an effect to edit it. Open controller for camera input, routing and presets.",
              22,539,875,25,14,failed?orange:quiet);
    }
};
AudioProcessorEditor* Processor::createEditor(){return new Editor(*this);}
}
juce::AudioProcessor* JUCE_CALLTYPE createPluginFilter(){return new gestalt::Processor();}
