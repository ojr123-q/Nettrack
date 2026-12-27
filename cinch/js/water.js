/* Living water: one WebGL pass for pond bed, refraction, caustic light and ripples.
   Falls back to the 2D painter in art.js when WebGL is missing or the context is lost. */
(function (root) {
  'use strict';
  const VS = 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}';
  const FS = `
precision highp float;
uniform vec2 R; uniform float t, S, N, P; uniform vec3 cD, cM, cL, cB; uniform vec4 rip[8];
vec2 h2(vec2 p){ p=fract(p*vec2(.1031,.1030)); p+=dot(p,p.yx+33.33); return fract((p.xx+p.yx)*p.xy*vec2(13.7,17.3)); }
float ns(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i).x,h2(i+vec2(1,0)).x,f.x),mix(h2(i+vec2(0,1)).x,h2(i+vec2(1,1)).x,f.x),f.y); }
vec3 stones(vec2 p){ vec2 i=floor(p),f=fract(p); float a=9.,b=9.; vec2 id=vec2(0.);
  for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 g=vec2(float(x),float(y)),o=h2(i+g)*.72+.14; vec2 q=g+o-f; q.y*=1.18; float d=dot(q,q); if(d<a){b=a;a=d;id=i+g;} else if(d<b) b=d; }
  return vec3(sqrt(b)-sqrt(a),h2(id+7.).x,sqrt(a)); }
float caustic(vec2 u,float T){ vec2 p=mod(u*6.2831,6.2831)-250.,i=p; float c=1.;
  for(int n=0;n<4;n++){ float k=T*(1.-3.5/float(n+1)); i=p+vec2(cos(k-i.x)+sin(k+i.y),sin(k-i.y)+cos(k+i.x)); c+=1./length(vec2(p.x/(sin(i.x+k)/.005),p.y/(cos(i.y+k)/.005))); }
  c=1.17-pow(c/4.,1.4); return pow(abs(c),8.); }
void main(){
  vec2 u=vec2(gl_FragCoord.x,R.y-gl_FragCoord.y)/S; // css pixels, y down
  vec2 off=vec2(ns(u*.02+t*.22)-.5,ns(u*.02+9.-t*.19)-.5)*9.; float crest=0.;
  for(int i=0;i<8;i++){ vec4 r=rip[i]; if(r.w<=0.) continue; vec2 d=u-r.xy; float l=length(d)+.01,front=r.z*105.; float w=exp(-pow((l-front)/13.,2.))*r.w*max(0.,1.-r.z/1.5); float s=sin((l-front)*.34); off+=d/l*s*w*11.; crest+=s*w; }
  vec2 q=u+off; float depth=smoothstep(.25,.8,ns(q*.0052+3.)*.65+ns(q*.013+1.)*.35);
  vec3 c=mix(cM,cD,depth*.86+.14*u.y*S/R.y); // clean colour first: turquoise shallows into ocean blue
  float shal=1.-smoothstep(.0,.62,depth);
  vec3 st=stones(q/36.); float peb=step(.80,st.y)*smoothstep(.40,.34,st.z);
  c=mix(c,mix(cM,vec3(1.),.30)*mix(vec3(1.),cB,.45),shal*(.62+.2*ns(q*.05)));  // sunlit sand glowing through the shallows
  c=mix(c,mix(cM,cL,.18+.3*fract(st.y*9.))*(1.1-.7*st.z),peb*(.22+.26*shal)); // a few smooth pebbles
  float ca=caustic(q/310.,t*.4+20.); ca=smoothstep(.10,.62,ca)*.75+ca*.35; // light drawn as crisp ribbons
  c+=cL*ca*mix(.44,.15,depth)*N;
  c+=cL*(max(0.,crest)*.62)+min(0.,crest)*.12;
  float sh=ns(vec2(u.x*.012+t*.05,u.y*.045-t*.12)); c+=cL*smoothstep(.74,.95,sh)*.10; // sky sheen
  float ray=ns(vec2((u.x-u.y*.62)*.013+t*.05,t*.07))*.6+ns(vec2((u.x-u.y*.62)*.034-t*.04,5.))*.4; c+=cL*smoothstep(.48,.86,ray)*(1.-u.y*S/R.y)*.24*N; // light shafts from the top left
  vec2 v=u/(R/S)-.5; c=mix(c,cD*.72,smoothstep(.12,.62,dot(v,v))*.5);
  if(P>.5){ // woodblock: flat inks and hand-cut wave lines
    float d2=floor(depth*3.+.5)/3.; c=mix(cM,cD,d2*.9);
    vec2 w=q/vec2(46.,23.); float row=floor(w.y); w.x+=mod(row,2.)*.5; vec2 f=vec2(fract(w.x)-.5,fract(w.y)); float m=0.;
    for(int k=0;k<2;k++){ vec2 g=k==0?f:vec2(f.x-sign(f.x)*.5,f.y+1.); float l=length(vec2(g.x*2.,g.y-0.)); m=max(m,step(abs(fract(l*3.2)-.5),.10)*step(l,1.04)); }
    c=mix(c,cL,m*.30*(1.-d2*.55)); c+=cL*smoothstep(.25,.4,max(0.,crest))*.5; c*=.97+.05*h2(floor(u*1.5)).x;
  }
  gl_FragColor=vec4(c,1.);
}`;
  const hex = h => [1, 3, 5].map(i => parseInt(h.substr(i, 2), 16) / 255);
  let gl, U, cv, S = 1, ready = false, rips = [], ri = 0;
  function build() {
    const mk = (ty, s) => { const o = gl.createShader(ty); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; };
    const p = gl.createProgram(); gl.attachShader(p, mk(gl.VERTEX_SHADER, VS)); gl.attachShader(p, mk(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('link');
    gl.useProgram(p); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const a = gl.getAttribLocation(p, 'a'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
    U = {}; for (const n of ['R', 't', 'S', 'N', 'P', 'cD', 'cM', 'cL', 'cB', 'rip']) U[n] = gl.getUniformLocation(p, n); ready = true;
  }
  root.Water = {
    init(c) {
      cv = c;
      try {
        gl = c.getContext('webgl', { alpha: false, antialias: false, depth: false, powerPreference: 'low-power' }); if (!gl) return false;
        c.addEventListener('webglcontextlost', e => { e.preventDefault(); ready = false; }); c.addEventListener('webglcontextrestored', () => { try { build(); } catch (e) { ready = false; } });
        build();
      } catch (e) { ready = false; } return ready;
    },
    get ok() { return ready; },
    size(w, h, q) { if (!cv) return; S = q; cv.width = Math.max(1, Math.round(w * S)); cv.height = Math.max(1, Math.round(h * S)); },
    ripple(x, y, p) { rips[ri++ % 8] = { x, y, t: 0, p: p || 1 }; },
    step(dt) { for (const r of rips) if (r) r.t += dt; },
    draw(P, t, calm) {
      if (!ready) return;
      gl.viewport(0, 0, cv.width, cv.height); gl.uniform2f(U.R, cv.width, cv.height); gl.uniform1f(U.S, S); gl.uniform1f(U.t, calm ? t * .3 : t); gl.uniform1f(U.N, P.glow); gl.uniform1f(U.P, P.print ? 1 : 0);
      gl.uniform3fv(U.cD, hex(P.deep)); gl.uniform3fv(U.cM, hex(P.water)); gl.uniform3fv(U.cL, hex(P.light)); gl.uniform3fv(U.cB, hex(P.bed));
      const a = new Float32Array(32); for (let i = 0; i < 8; i++) { const r = rips[i]; if (r && r.t < 1.5) a.set([r.x, r.y, r.t, r.p], i * 4); } gl.uniform4fv(U.rip, a);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
  };
})(window);
