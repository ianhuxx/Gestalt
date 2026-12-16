#include "Processor.h"
#include <juce_gui_basics/juce_gui_basics.h>

namespace gestalt {
using namespace juce;
const Colour orange(0xffe8b76d), paper(0xfff4f3ed), quiet(0xffa8aaae), panel(0xff191a1e), rule(0xff37383e);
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
    void drawRotarySlider(Graphics& g,int x,int y,int width,int height,float position,float a,float b,Slider& s) override {
        const float r=.45f*float(jmin(width,height)),cx=float(x)+float(width)*.5f,cy=float(y)+float(height)*.5f;
        const float angle=a+position*(b-a);
        auto ring=[&](float to,Colour col){
            Path p;p.addCentredArc(cx,cy,r,r,0,a,to,true);g.setColour(col);
            g.strokePath(p,PathStrokeType(2.5f,PathStrokeType::curved,PathStrokeType::rounded));
        };
        ring(b,rule);ring(angle,orange);
        g.setGradientFill(ColourGradient(Colour(0xff4e5157),cx,cy-r,Colour(0xff212327),cx,cy+r,false));
        g.fillEllipse(cx-r+6,cy-r+6,2*r-12,2*r-12);
        g.setColour(paper);
        g.drawLine(cx+.36f*r*std::sin(angle),cy-.36f*r*std::cos(angle),
                   cx+.73f*r*std::sin(angle),cy-.73f*r*std::cos(angle),2.5f);
        ignoreUnused(s);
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
    int selected=3;
    int indexFor(size_t slot) const {
        return slot<8?parameter[order[slot]][0]:parameter[selected][slot-8];
    }
    void attach(size_t slot){
        sa[slot].reset();
        auto& s=dials[slot];
        const int id=indexFor(slot);
        s.setName(names[id]);
        sa[slot]=std::make_unique<State::SliderAttachment>(proc.state,ids[id],s);
        s.setDoubleClickReturnValue(true,initial[size_t(id)]);
        s.setEnabled(!proc.controlled(id));
    }
    void showModule(int module){
        selected=module;
        for(size_t j=0;j<8;++j)tabs[j].setToggleState(order[j]==selected,dontSendNotification);
        for(size_t j=8;j<11;++j)attach(j);
        repaint();
    }
    Frame frame;
    bool fresh=false,failed=false,driven=false;
    Params last{};
    void timerCallback() override {
        auto f=proc.snapshot();
        auto v=proc.values();
        bool drive=false;
        for(int i=0;i<32;++i)drive|=proc.controlled(i);
        for(size_t i=0;i<11;++i)dials[i].setEnabled(!proc.controlled(indexFor(i)));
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
            b.setClickingTogglesState(true);b.setButtonText("FX");b.setName(names[24+m]);
            ba[i]=std::make_unique<State::ButtonAttachment>(p.state,ids[24+m],b);
            auto& tab=tabs[i];addAndMakeVisible(tab);tab.setButtonText(title[m]);
            tab.onClick=[this,m]{showModule(m);};
        }
        showModule(3);
        setSize(920,574);timerCallback();startTimerHz(20);
    }
    ~Editor() override {stopTimer();setLookAndFeel(nullptr);}
    void resized() override {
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
        label("S E L E C T E D    F X",45,215,225,26,13,orange);
        label(title[selected],43,240,232,50,40);
        label(selected==7?"Release to capture again":"Double-click a dial to reset",45,298,243,26,15,quiet);
        for(int j=0;j<3;++j){
            const int i=parameter[selected][j],x=300+194*j;
            label(names[i],x,194,194,23,16,paper,Justification::centred);
            label(display(i,v[size_t(i)]),x,321,194,25,18,orange,Justification::centred);
        }
        for(int j=0;j<8;++j){
            const int i=indexFor(size_t(j)),x=20+j*110;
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
