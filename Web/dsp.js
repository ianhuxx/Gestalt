
'use strict';
// Stereo insert. Only prepare and message handling allocate storage.
class GestaltDSP {
    constructor(rate,initial) {
        this.rate=rate;
        this.s=Float64Array.from(initial);
        this.lag=1-Math.exp(-1/(.013*rate));
        this.size=Math.ceil(rate*1.01)+4;
        this.write=0;
        this.phase=this.trem=this.chorus=this.position=this.length=this.anchor=0;
        this.repeating=this.firstPass=false;
        this.lines=Array.from({length:2},()=>({
            echo:new Float32Array(this.size),mod:new Float32Array(this.size),
            cut:new Float32Array(this.size),slice:new Float32Array(Math.ceil(.60*rate)+2),
            stage:new Float64Array(6),tone:0,a:0,b:0,fb:0,echoTone:0,previous:0
        }));
        this.room=[.0233,.0297,.0313,.0371,.0411,.0437,.0479,.0531].map(t=>{
            const buffer=new Float32Array(Math.floor(rate*t)|1);
            return {buffer,t:buffer.length/rate,p:0,lp:0,fb:0};
        });
        this.wet=new Float64Array(8);
        this.lr=new Float64Array(2);
    }
    tap(buffer,delay){
        let p=this.write-delay;
        if(p<0)p+=this.size;
        const i=Math.floor(p);
        return buffer[i]+(p-i)*(buffer[i+1===this.size?0:i+1]-buffer[i]);
    }
    process(left,right,outL,outR,target) {
        const sr=this.rate,s=this.s,w=this.wet,z=this.lr,twopi=2*Math.PI;
        let g,q,gain,trim,tone,sweep,echo,depth,roomTone;
        for(let n=0;n<outL.length;n++){
            for(let k=0;k<32;k++){
                const delta=target[k]-s[k];
                if(delta!==0)s[k]=Math.abs(delta)<1e-7?target[k]:s[k]+this.lag*delta;
            }
            if((n&15)===0){
                g=Math.tan(Math.PI*Math.min(.45,80*250**s[3]/sr));
                q=1/(.55*14**s[7]);
                gain=10**(s[13]*1.2);
                trim=.5/Math.sqrt(gain);
                tone=1-Math.exp(-twopi*600*30**s[14]/sr);
                const a=Math.tan(Math.PI*210*8**(.5+.5*Math.sin(this.phase))/sr);
                sweep=(a-1)/(a+1);
                echo=sr*.035*28**s[16];
                depth=(1+10*s[19])*.001*sr;
                roomTone=1-Math.exp(-twopi*900*17**s[8]/sr);
                const decay=-6.907755/(.5+4.5*s[4]);
                for(let j=0;j<8;j++)this.room[j].fb=Math.exp(decay*this.room[j].t);
            }
            const trem=Math.sin(this.trem);
            const amp=1-s[25]*s[1]*(.5+.5*(trem+s[9]*(Math.tanh(6*trem)-trem)));
            const mix=s[21]*s[31];
            if(mix<.008)this.repeating=false;
            if(mix>.025&&!this.repeating){
                this.repeating=this.firstPass=true;
                this.position=0;
                this.length=Math.round(sr*.03*20**s[22]);
                this.anchor=(this.write-this.length+this.size)%this.size;
            }
            const gate=this.length*(.1+.9*s[23]);
            const envelope=Math.max(0,Math.min(1,this.position/(sr*.002),(gate-this.position)/(sr*.002)));
            const osc=Math.sin(this.chorus);
            const drive=s[12]*s[28],wet=s[27]*Math.min(1,30*(1-s[3])+s[11]);
            for(let ch=0;ch<2;ch++){
                const c=this.lines[ch];
                let x=ch?right[n]:left[n];
                const dry=x;
                if(drive>.00001){
                    const wave=trim*(Math.tanh(.5*(x+c.previous)*gain)+Math.tanh(x*gain));
                    c.tone+=tone*(wave-c.tone);x+=drive*(c.tone-x);
                }
                c.previous=dry;
                const bp=(c.a+g*(x-c.b))/(1+g*(g+q)),lp=c.b+g*bp;
                c.a=2*bp-c.a;c.b=2*lp-c.b;
                x+=wet*(lp+s[11]*(x-q*bp-2*lp)-x);
                let y=x+.76*s[10]*c.fb;
                for(let j=0;j<6;j++){
                    const m=c.stage[j]+sweep*y;c.stage[j]=y-sweep*m;y=m;
                }
                c.fb=Math.tanh(y);
                x+=.5*s[26]*s[2]*(y-x);
                c.mod[this.write]=x;
                x+=.5*s[30]*s[18]*(this.tap(c.mod,sr*.014+depth*(ch?-osc:osc))-x);
                x*=amp;
                c.cut[this.write]=x;
                if(this.repeating){
                    if(this.firstPass)c.slice[this.position]=c.cut[(this.anchor+this.position)%this.size];
                    x+=mix*(c.slice[this.position]*envelope-x);
                }
                c.echoTone+=.43*(this.tap(c.echo,echo)-c.echoTone);
                z[ch]=x;
            }
            for(let ch=0;ch<2;ch++){
                this.lines[ch].echo[this.write]=z[ch]+s[17]*.88*Math.tanh(this.lines[1-ch].echoTone);
                z[ch]+=s[29]*s[15]*(this.lines[ch].echoTone-.58*z[ch]);
            }
            for(let j=0;j<8;j++)w[j]=this.room[j].buffer[this.room[j].p];
            const wetL=(w[0]-w[1]+w[2]-w[3]+w[4]-w[5]+w[6]-w[7])*.35355339;
            const wetR=(w[0]+w[1]-w[2]-w[3]+w[4]+w[5]-w[6]-w[7])*.35355339;
            for(let step=1;step<8;step*=2)for(let base=0;base<8;base+=2*step)
                for(let j=base;j<base+step;j++){
                    const u=w[j];w[j]+=w[j+step];w[j+step]=u-w[j+step];
                }
            for(let j=0;j<8;j++){
                const d=this.room[j];d.lp+=roomTone*(w[j]*.35355339-d.lp);
                d.buffer[d.p]=z[j&1]*(j&4?-.32:.32)+d.fb*d.lp;
                if(++d.p===d.buffer.length)d.p=0;
            }
            outL[n]=z[0]+s[24]*s[0]*(wetL-.85*z[0]);
            outR[n]=z[1]+s[24]*s[0]*(wetR-.85*z[1]);
            if(this.repeating&&++this.position>=this.length){
                this.position=0;this.firstPass=false;
            }
            if(++this.write===this.size)this.write=0;
            this.phase+=twopi*(.05+3.95*s[6])/sr;
            this.trem+=twopi*(.5+11.5*s[5])/sr;
            this.chorus+=twopi*(.08+2.92*s[20])/sr;
            if(this.phase>=twopi)this.phase-=twopi;
            if(this.trem>=twopi)this.trem-=twopi;
            if(this.chorus>=twopi)this.chorus-=twopi;
        }
    }
}
if(typeof module!=='undefined')module.exports=GestaltDSP;
