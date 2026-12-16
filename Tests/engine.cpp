#include "Engine.h"
#include <chrono>
#include <cstdio>
#include <cstdlib>
#include <random>
using namespace gestalt;
static void require(bool b){ if(!b){std::fputs("DSP assertion failed\n",stderr);std::exit(1);} }
int main(){
    for(int hz:{44100,48000,96000,192000}){
        Engine dsp;
        Params p=initial;
        std::array<float,257> l{},r{};
        for(int i=24;i<32;++i)p[i]=0;
        dsp.prepare(hz,p);
        l[0]=1;r[0]=-.25f;
        dsp.render(l.data(),r.data(),257,p);
        require(l[0]==1&&r[0]==-.25f);
        for(int i=1;i<257;++i)require(l[i]==0&&r[i]==0);
        p[24]=1;p[0]=1;
        dsp.prepare(hz,p);
        bool tail=false;
        for(int i=0;i<2*hz;i+=257){
            if(i!=0){l.fill(0);r.fill(0);}
            dsp.render(l.data(),r.data(),257,p);
            for(int j=0;j<257;++j)if(i>hz/20&&std::abs(l[j])>1.e-5f)tail=true;
        }
        require(tail);
        std::mt19937 rng(123U);p=initial;dsp.prepare(hz,p);
        for(int k=0;k<1000;++k){
            for(auto& v:p)v=float(rng()%2);
            for(auto& v:l)v=.1f*std::sin(float(rng()%1000));
            r=l;
            dsp.render(l.data(),k%2?r.data():nullptr,257,p);
            for(auto a:{l,r})for(auto x:a)require(std::isfinite(x)&&std::abs(x)<4);
        }
        p=initial;
        p[12]=.22f;p[15]=.27f;p[18]=.4f;p[3]=.75f;
        dsp.prepare(hz,p);
        volatile float sum=0;
        const auto started=std::chrono::steady_clock::now();
        for(int k=0;k<10*hz;k+=128){
            p[21]=(k%hz>hz/2)?.9f:0.f;
            l.fill(.02f);r.fill(-.01f);
            dsp.render(l.data(),r.data(),128,p);sum+=l[k%128];
        }
        const double sec=std::chrono::duration<double>(std::chrono::steady_clock::now()-started).count();
        std::printf("%d Hz, stereo: 10 seconds in %.4fs, %.2f%% of one core (DSP only), checksum %.4f\n",hz,sec,sec*10,double(sum));
    }
}
