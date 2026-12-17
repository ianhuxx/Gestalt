#pragma once
#include <algorithm>
#include <array>
#include <cmath>
#include <vector>
#include <cstddef>

namespace gestalt {
using std::size_t;
using Params = std::array<float, 32>;
inline constexpr Params initial {
    .22f,.26f,.28f,1.f,.48f,.30f,.12f,.21f,.62f,.18f,.16f,0.f,
    0.f,.36f,.75f,0.f,.52f,.41f,0.f,.46f,.2f,0.f,.56f,.85f,
    1.f,1.f,1.f,1.f,1.f,1.f,1.f,1.f
};
// Quarter-note multiples. Index zero keeps the original free-running parameters.
inline constexpr float divisions[]{0.f, 1.f, .5f, 1.f/3.f, .25f, .125f};
inline float beatSeconds(float bpm,int division) noexcept {
    if(division<=0||division>=6||!std::isfinite(bpm)||bpm<20||bpm>400)return 0;
    return 60.f*divisions[division]/bpm;
}
inline constexpr float pi=3.14159265358979323846f;

class Engine {
    struct Delay {
        std::vector<float> data;
        int pos=0;
        float low=0, feedback=0, seconds=0;
        void init(double rate, float sec) {
            const auto size = (int)(rate*sec) | 1;
            data.assign(static_cast<size_t>(size), 0.f);
            seconds=float(size/rate);
            low=feedback=0; pos=0;
        }
        float read() noexcept { return data[(size_t)pos]; }
        void write(float v) noexcept {
            data[(size_t)pos]=v;
            if(++pos==(int)data.size())pos=0;
        }
    };
    struct Strip {
        std::vector<float> echo,mod,history,slice;
        float s1=0,s2=0,feedback=0,previous=0,tone=0,echoTone=0;
        void allocate(size_t capacity) {
            echo.resize(capacity);mod.resize(capacity);
            history.resize(capacity);slice.resize(capacity);
        }
        std::array<float,6> ap{};
        float filter(float x,float g,float k,float wet,float high) noexcept {
            // Topology-preserving transform, two-pole state variable filter
            const float bp=(s1+g*(x-s2))/(1+g*(g+k)),lp=s2+g*bp;
            s1=2*bp-s1; s2=2*lp-s2;
            return x+(lp+high*(x-k*bp-2*lp)-x)*wet;
        }
        float phase(float x,float c,float mix,float regen) noexcept {
            float y=x+feedback*regen;
            for(auto& s:ap){
                const float next=s+c*y;
                s=y-c*next; y=next;
            }
            feedback=std::tanh(y);
            return x+.5f*mix*(y-x);
        }
    };
    std::array<Strip,2> strip{};
    std::array<Delay,8> room{};
    Params smooth=initial;
    float sr=48000, speed=0, damp=0, phase=0, trem=0, filterCoeff=0, sweepCoeff=0;
    float k=0,gain=0,trim=0,tone=0,echo=0,depth=0,chorus=0;
    int tick=0;
    size_t capacity=0,head=0,position=0,length=0,anchor=0;
    bool repeating=false,firstPass=false;
    float tap(const std::vector<float>& line,float delay) const noexcept {
        float p=float(head)-delay;
        if(p<0)p+=float(capacity);
        const auto i=size_t(p);
        const auto next=i+1==capacity?0:i+1;
        return line[i]+(p-float(i))*(line[next]-line[i]);
    }
    void coefficients() noexcept {
        const float cutoff=std::min(.45f*sr,80.f*std::pow(250.f,smooth[3]));
        filterCoeff=std::tan(pi*cutoff/sr);
        const float f=210.f*std::pow(8.f,.5f+.5f*std::sin(phase));
        const float t=std::tan(pi*f/sr);
        sweepCoeff=(t-1)/(t+1);
        k=1.f/(.55f*std::pow(14.f,smooth[7]));
        gain=std::pow(10.f,1.2f*smooth[13]);trim=.5f/std::sqrt(gain);
        tone=1-std::exp(-2*pi*600*std::pow(30.f,smooth[14])/sr);
        echo=sr*.035f*std::pow(28.f,smooth[16]);
        depth=(1+10*smooth[19])*.001f*sr;
        damp=1-std::exp(-2*pi*900*std::pow(17.f,smooth[8])/sr);
        const float decay=.5f+4.5f*smooth[4];
        for(auto& d:room)d.feedback=std::exp(-6.907755f*d.seconds/decay);
    }
    void space(float& l,float& r,float mix) noexcept {
        constexpr float norm=.3535533905932738f;
        float a[8]{};
        for(int i=0;i<8;++i)a[i]=room[(size_t)i].read();
        const float wetL=(a[0]-a[1]+a[2]-a[3]+a[4]-a[5]+a[6]-a[7])*norm;
        const float wetR=(a[0]+a[1]-a[2]-a[3]+a[4]+a[5]-a[6]-a[7])*norm;
        // Orthonormal feedback matrix. No allocations or locks during rendering.
        for(int step=1;step<8;step*=2)
            for(int start=0;start<8;start+=2*step)
                for(int j=start;j<start+step;++j) {
                    const float v=a[j];
                    a[j]+=a[j+step]; a[j+step]=v-a[j+step];
                }
        for(int i=0;i<8;++i) {
            auto& d=room[(size_t)i];
            d.low+=damp*(a[i]*norm-d.low);
            const float injection=((i&1)?r:l)*((i&4)?-.32f:.32f);
            d.write(injection+d.feedback*d.low);
        }
        l+=mix*(wetL-.85f*l); r+=mix*(wetR-.85f*r);
    }
public:
    void prepare(double rate, const Params& values=initial) {
        sr=(float)std::clamp(rate,8000.,768000.);
        smooth=values;strip={};tick=0;trem=phase=0;
        speed=1-std::exp(-1.f/(sr*.013f));
        capacity=size_t(std::ceil(sr*1.12f))+4;
        for(auto& lane:strip)lane.allocate(capacity);
        chorus=0;head=position=length=anchor=0;repeating=firstPass=false;
        constexpr float times[]{.0233f,.0297f,.0313f,.0371f,.0411f,.0437f,.0479f,.0531f};
        for(int i=0;i<8;++i)room[(size_t)i].init(sr,times[i]);
    }
    void render(float* left,float* right,int n,const Params& p,float bpm=120,
                int pulseDivision=0,int sliceDivision=0) noexcept {
        const float beat=beatSeconds(bpm,pulseDivision),sliceTime=beatSeconds(bpm,sliceDivision);
        const float hz=beat>0?1.f/beat:0.f;
        for(int i=0;i<n;++i){
            auto& s=smooth;
            for(size_t j=0;j<p.size();++j){
                const float delta=p[j]-s[j];
                const float v=s[j]+speed*delta;
                s[j]=v==s[j]?p[j]:v;
            }
            if(tick==0)coefficients();
            tick=(tick+1)&15;
            const float wave=std::sin(trem),osc=std::sin(chorus);
            const float amp=1-s[25]*s[1]*(.5f+.5f*(wave+s[9]*(std::tanh(6*wave)-wave)));
            const float wet=s[27]*std::min(1.f,30*(1-s[3])+s[11]);
            const float mix=s[21]*s[31],drive=s[12]*s[28];
            if(mix<.008f)repeating=false;
            if(mix>.025f&&!repeating){
                repeating=firstPass=true;
                const float seconds=sliceTime>0?std::clamp(sliceTime,.03f,1.f):.03f*std::pow(20.f,s[22]);
                length=size_t(std::round(seconds*sr));
                position=0;
                anchor=(head+capacity-length)%capacity;
            }
            const float gate=float(length)*(.1f+.9f*s[23]);
            const float env=std::clamp(std::min(float(position),gate-float(position))/(.002f*sr),0.f,1.f);
            float z[]{left[i],right?right[i]:left[i]};
            for(size_t ch=0;ch<2;++ch){
                auto& c=strip[ch];
                float& x=z[ch];
                if(drive>.00001f){
                    const float v=trim*(std::tanh(.5f*(x+c.previous)*gain)+std::tanh(x*gain));
                    c.tone+=tone*(v-c.tone);
                    x+=drive*(c.tone-x);
                }
                c.previous=ch&&right?right[i]:left[i];
                x=c.filter(x,filterCoeff,k,wet,s[11]);
                x=c.phase(x,sweepCoeff,s[26]*s[2],s[10]*.76f);
                c.mod[head]=x;
                x+=.5f*s[30]*s[18]*(tap(c.mod,sr*.014f+depth*(ch?-osc:osc))-x);
                x*=amp;
                c.history[head]=x;
                if(repeating){
                    // Copy just one frame per sample, never the whole loop on a trigger.
                    if(firstPass)c.slice[position]=c.history[(anchor+position)%capacity];
                    x+=mix*(c.slice[position]*env-x);
                }
                c.echoTone+=.43f*(tap(c.echo,echo)-c.echoTone);
            }
            for(size_t ch=0;ch<2;++ch){
                strip[ch].echo[head]=z[ch]+s[17]*.88f*std::tanh(strip[1-ch].echoTone);
                z[ch]+=s[29]*s[15]*(strip[ch].echoTone-.58f*z[ch]);
            }
            if(repeating&&++position==length){position=0;firstPass=false;}
            if(++head==capacity)head=0;
            float l=z[0],r=z[1];
            space(l,r,s[0]*s[24]);
            chorus+=2*pi*(.08f+2.92f*s[20])/sr;
            if(chorus>=2*pi)chorus-=2*pi;
            left[i]=right?l:.5f*(l+r);
            if(right)right[i]=r;
            phase+=2*pi*(.05f+3.95f*smooth[6])/sr;
            trem+=2*pi*(hz>0?hz:.5f+11.5f*smooth[5])/sr;
            if(phase>=2*pi)phase-=2*pi;
            if(trem>=2*pi)trem-=2*pi;
        }
    }
};
} // namespace gestalt
