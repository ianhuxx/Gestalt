'use strict';
class Sound {
    constructor() { this.nodes = []; this.playing = false; }
    async prepare(){
        if(!this.ctx){
            const c=new AudioContext({latencyHint:'interactive'});
            try{
                const moduleSource=GestaltDSP.toString()+'\n'+`
                    class PerformanceRack extends AudioWorkletProcessor{
                        constructor({processorOptions}){
                            super();
                            this.target=processorOptions;
                            this.fx=new GestaltDSP(sampleRate,this.target);
                            this.port.onmessage=e=>{this.target=e.data};
                        }
                        process(inputs,outputs){
                            const pair=inputs[0],out=outputs[0];
                            if(pair.length)this.fx.process(pair[0],pair[1]||pair[0],out[0],out[1],this.target);
                            return true;
                        }
                    }
                    registerProcessor('gestalt-live',PerformanceRack);`;
                const url=URL.createObjectURL(new Blob([moduleSource],{type:'text/javascript'}));
                try{await c.audioWorklet.addModule(url)}finally{URL.revokeObjectURL(url)}
                const initial=typeof current!=='undefined'?current.concat(fxOn.map(Number)):Motion.initial.concat(Array(8).fill(1));
                this.processor=new AudioWorkletNode(c,'gestalt-live',{outputChannelCount:[2],processorOptions:initial});
                this.master=c.createDynamicsCompressor();
                this.master.threshold.value=-8;this.master.ratio.value=10;
                this.input=c.createGain();this.input.gain.value=.64;
                this.input.connect(this.processor).connect(this.master).connect(c.destination);
                this.ctx=c;
            }catch(err){await c.close?.();throw err}
        }
        await this.ctx.resume();
    }
    set(v,on){
        if(!this.processor)return;
        const next=v.concat(on.map(Number));
        if(next.length!==32||next.every((x,i)=>x===this.last?.[i]))return;
        this.last=next;this.processor.port.postMessage(next);
    }
    stop() {
        this.playing = false;
        for (const n of this.nodes) {
            try {
                n.stop();
            }
            catch { }
        }
        this.nodes = [];
        if(!this.restarting&&this.ctx?.state==='running'&&typeof this.ctx.close==='function')this.ctx.suspend().catch(()=>{});
    }
    async play(buf = null) {
        await this.prepare();
        this.restarting=true;this.stop();this.restarting=false;
        const c = this.ctx;
        if (!buf) {
            const rate = c.sampleRate, beat = 60 / 105 / 2;
            buf = c.createBuffer(2, Math.round(32 * beat * rate), rate);
            const notes = [45, 52, 57, 60, 64, 71, 67, 64, 41, 48, 55, 60, 64, 67, 69, 72, 48, 55, 59, 62, 64, 67, 71, 74, 43, 50, 57, 59, 62, 67, 64, 59];
            for (let ch = 0; ch < 2; ch++) {
                const arr = buf.getChannelData(ch);
                notes.forEach((n, j) => {
                    const f = 440 * 2 ** ((n - 69) / 12), k = Math.round(j * beat * rate);
                    for (let a = 0; a < rate * 1.65; a++) {
                        const t = a / rate, ph = 2 * Math.PI * f * t;
                        const env = .31 * (1 - Math.exp(-t * 260)) * Math.exp(-t * (j % 8 ? 5.3 : 2.6));
                        arr[(a + k) % arr.length] += env * (.78 + .19 * Math.sin(ch * 3.14 + j * 1.3)) * (Math.sin(ph + .4 * Math.sin(2 * ph) * Math.exp(-t * 8)) + .24 * Math.sin(ph * 2.005) + .12 * Math.sin(ph * 3.01));
                    }
                });
            }
        }
        const player = c.createBufferSource();
        player.buffer = buf;
        player.loop = true;
        player.connect(this.input);
        player.start();
        this.nodes.push(player);
        this.playing = true;
    }
}
