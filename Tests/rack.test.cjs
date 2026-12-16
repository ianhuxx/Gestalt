
'use strict';
const Engine=require('../Web/dsp.js');
function check(ok,message){if(!ok)throw Error(message)}
const base=[.22,.26,.28,.52,.48,.30,.12,.21,.62,.18,.16,0,.61,.36,.75,.47,.52,.41,.59,.46,.2,0,.56,.85,0,0,0,0,0,0,0,0];
for(const rate of [44100,48000,96000]){
    const seconds=1.6,block=128;
    const [l,r,a,b]=Array.from({length:4},()=>new Float32Array(block));
    for(let module=-1;module<=8;module++){
        const p=base.slice();
        if(module===8)p.fill(1,24);
        else if(module>=0)p[24+module]=1;
        const dsp=new Engine(rate,p);
        let err=0,held=0,after=0,length=0,zeroes=0,peak=0;
        for(let at=0;at<rate*seconds;at+=block){
            const t=at/rate;
            for(let i=0;i<block;i++){
                l[i]=t<.42?.1*Math.sin((at+i)*2*Math.PI*443/rate):0;
                r[i]=t<.42?.12*Math.sin((at+i)*2*Math.PI*127/rate):0;
            }
            if(module===7||module===8)p[21]=t>.39&&t<1.2?1:0;
            if(module===7&&t>.6)p[22]=.25;
            dsp.process(l,r,a,b,p);
            if(t>.5&&t<1.14&&module===7){
                if(!length)length=dsp.length;
                check(dsp.length===length,'Slice changed while held');
            }
            for(let i=0;i<block;i++){
                const amp=Math.max(Math.abs(a[i]),Math.abs(b[i]));
                peak=Math.max(peak,amp);
                err+=Math.abs(a[i]-l[i])+Math.abs(b[i]-r[i]);
                if(t>.85&&t<1.14){held+=amp;if(amp<.000001)zeroes++}
                if(t>1.48)after+=amp;
            }
        }
        check(Number.isFinite(peak)&&peak<2,'Signal out of bounds '+module);
        check(module===-1?err===0:err>1,'Bypass or insert '+module);
        if(module===7)check(held>20&&after<.001&&zeroes>10&&!dsp.repeating,'Stutter did not hold, gate or release');
    }
    console.log('PASS '+rate+' Hz. Bypass, 8 inserts, stereo rack and slice release.');
}
const p=base.slice();p.fill(1,24);
const fx=new Engine(48000,p),x=new Float32Array(128).fill(.023),y=new Float32Array(128),z=new Float32Array(128);
const started=Date.now();
for(let i=0;i<3750;i++){p[3]=.15+.8*i/3750;p[21]=i%500>330?1:0;fx.process(x,x,y,z,p)}
console.log('10 s, 48 kHz / 128 samples, all inserts. Elapsed '+(Date.now()-started)+' ms (isolated JS engine).');
