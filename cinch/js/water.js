/* Living water: one WebGL pass of flat bands that swell, drift and bend round the rope.
   Falls back to the 2D painter in art.js when WebGL is missing or the context is lost. */
(function (root) {
  'use strict';
  const VS = 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}';
  const FS = `
precision highp float;
uniform vec2 R; uniform float t, S, N, P, M; uniform vec3 cD, cM, cL, cB; uniform vec4 rip[8], lp; uniform vec3 W; // band height, swell, dark strands
float h1(float n){ return fract(sin(n*12.9898)*4375.5453); }
float edge(float d){ return clamp(d*S+.5,0.,1.); } // one clean pixel of softening
void main(){
  vec2 u=vec2(gl_FragCoord.x,R.y-gl_FragCoord.y)/S, z=R/S, q=u; float ring=0.; // css pixels, y down
  for(int i=0;i<8;i++){ vec4 r=rip[i]; if(r.w<=0.) continue; vec2 d=u-r.xy; float l=length(d)+.01, f=l-(8.+r.z*115.), a=r.w*max(0.,1.-r.z/1.5); q+=d/l*sin(clamp(f*.12,-3.14,3.14))*a*9.; ring=max(ring,edge(2.8*a*(1.-r.z*.5)-abs(f))*min(1.,a*1.6)); }
  if(lp.w>0.){ vec2 d=u-lp.xy; float m=max(dot(d,d),lp.z*lp.z*.6); q.y=u.y+(q.y-u.y)-d.y*lp.w*lp.z*lp.z/m; } // the sea bends round the rope, tightest where it is pulled
  float y=q.y+W.y*(7.*sin(q.x*.0172+q.y*.011+t*.26)+3.2*sin(q.x*.039-q.y*.017-t*.21));
  float row=floor(y/W.x), f=fract(y/W.x), w=.5+.17*sin(q.x*.011+row*1.9+t*.12); vec3 c;
  if(M<.5) c=mix(cM,cB,edge(min(f,w-f)*W.x));
  else if(M<1.5){ // clear shallows: a net of light on the sand
    vec2 p=q*.02; float e=t*.28; for(int i=0;i<3;i++) p+=.52*vec2(sin(p.y*1.9+e),cos(p.x*1.7-e*.8)); float n=abs(sin(p.x*1.5)+sin(p.y*1.5)), a=.5+.5*sin(q.x*.012-q.y*.009+t*.1);
    c=mix(cM,cB,edge((sin(q.x*.013+q.y*.008+t*.1)+sin(q.y*.012-q.x*.006))*34.)); c=mix(c,cL,edge((.07+.15*a-n)*16.)*(.07+.15*a));
  } else if(M<2.5){ // a still garden pond: slow, wide shapes like trees on the water
    float n=sin(q.x*.011+q.y*.006+t*.1)+sin(q.y*.014-q.x*.007-t*.08)+.55*sin(q.x*.024+q.y*.019+t*.06); c=mix(cM,cB,edge(n*36.)); c=mix(c,cD,edge((-.95-n)*36.)*.2); c=mix(c,cL,edge((n-1.35)*36.)*.14);
  } else if(M<3.5){ // the low sun laid down the water in dashes
    c=mix(cM,cB,edge(min(f,w-f)*W.x)); float r=floor(q.y/13.), g=fract(q.y/13.), hw=(34.+.13*u.y)*(.3+1.2*h1(r))+7.*sin(t*1.1+r*2.1), x=q.x-z.x*.36-13.*sin(r*1.7+t*.25)-(h1(r+40.)-.5)*34.;
    c=mix(c,cL,edge(2.7*sqrt(max(0.,1.-abs(x)/hw))-abs(g-.5)*13.)*step(abs(x),hw)*.6); float x2=q.x-z.x*(.1+.85*h1(r+9.)), h2=16.*max(0.,h1(r+70.)-.35)*(1.+.4*sin(t*.8+r)); c=mix(c,cL,edge(1.6*sqrt(max(0.,1.-abs(x2)/(h2+.1)))-abs(g-.5)*13.)*step(abs(x2),h2)*.4);
  } else if(M>4.5){ // 5: cracks frozen into clear ice. 6: heat finding its way up through rock
    float hot=step(5.5,M), e=t*.16*hot; float n=sin(q.x*.013+q.y*.009+1.)+sin(q.y*.012-q.x*.006+e); c=mix(cM,cB,edge(n*30.));
    float a=abs(sin(q.x*.0105+q.y*.017+1.4*sin(q.y*.012+e))), b2=abs(sin(q.x*.019-q.y*.008+1.2*sin(q.x*.014-e))), m=min(a,b2); c=mix(c,cL,edge((.022+.012*hot*sin(t*.9+q.x*.02)-m)*60.)*mix(.5,.42,hot)); c=mix(c,cL,edge((.09-m)*40.)*mix(.1,.12,hot));
  } else { // night: long calm swathes, hardly moving
    float n=sin(q.y*.021+q.x*.004+t*.07)+.8*sin(q.y*.037-q.x*.007-t*.05)+.35*sin(q.x*.013); c=mix(cM,cB,edge(n*26.)); c=mix(c,cD,edge((-.8-n)*26.)*.3);
  }
  float sun=edge(z.y*.36-u.y*.9-u.x*.42+16.*sin(u.x*.021+t*.13)+9.*sin(y*.05)); c=mix(c,cL,sun*.13*N); // one flat pool of light, top left
  float dp=edge(u.y-z.y*.72+13.*sin(u.x*.017-t*.11)+.12*u.x); c=mix(c,cD,dp*.2); // and one step down into the deep
  float b=floor(y/92.), v=y-(b+.5)*92.; float L1=z.x*(.05+.2*h1(b+3.)+.02*sin(t*.3+b)), L2=z.x*(.03+.17*h1(b+17.)+.02*sin(t*.26+b*2.));
  float s=max(1.-(z.x-u.x)/L1,0.), k=max(1.-u.x/L2,0.); float v2=v-23.;
  c=mix(c,cD,step(h1(b+31.),W.z)*max(edge(8.5*pow(s,.8)-abs(v))*step(.001,s),edge(7.*pow(k,.8)-abs(v2))*step(.001,k))*.92); // dark strands reach in from both sides
  vec2 g=vec2(u.x+t*3.,y)/vec2(118.,46.); float cl=floor(g.y)*7.+floor(g.x+h1(floor(g.y))*3.); float gx=fract(g.x+h1(floor(g.y))*3.)-.5, tw=max(0.,sin(t*(.5+h1(cl)*.6)+cl*2.4)); float gl=1.-abs(gx)/(.05+.24*tw*h1(cl+5.));
  c=mix(c,cL,edge(2.3*max(gl,0.)*tw-abs(fract(g.y)-.5)*46.)*step(.001,gl)*(.25+.55*sun)*step(.45,h1(cl+9.))); // a few glints
  c=mix(c,cL,ring*.6);
  if(P>.5){ float e=abs(fract(y/W.x+.02)-.02)*W.x; c=mix(c,cL,edge(.8-e)*.5); float e2=abs(f-w)*W.x; c=mix(c,cL,edge(.6-e2)*.32); c*=.985+.03*step(.5,h1(floor(u.y*1.3)+floor(u.x*.05)*3.)); } // woodblock: a cut line along each band, and the grain of the plank
  gl_FragColor=vec4(c,1.);
}`;
  const hex = h => [1, 3, 5].map(i => parseInt(h.substr(i, 2), 16) / 255);
  let gl, U, cv, S = 1, ready = false, rips = [], ri = 0, held = [0, 0, 1, 0];
  function build() {
    const mk = (ty, s) => { const o = gl.createShader(ty); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; };
    const p = gl.createProgram(); gl.attachShader(p, mk(gl.VERTEX_SHADER, VS)); gl.attachShader(p, mk(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('link');
    gl.useProgram(p); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const a = gl.getAttribLocation(p, 'a'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
    U = {}; for (const n of ['R', 't', 'S', 'N', 'P', 'M', 'cD', 'cM', 'cL', 'cB', 'rip', 'lp', 'W']) U[n] = gl.getUniformLocation(p, n); ready = true;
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
    loop(x, y, r, k) { held = [x, y, r, k]; },
    step(dt) { for (const r of rips) if (r) r.t += dt; },
    draw(P, t, calm) {
      if (!ready) return;
      gl.viewport(0, 0, cv.width, cv.height); gl.uniform2f(U.R, cv.width, cv.height); gl.uniform1f(U.S, S); gl.uniform1f(U.t, calm ? t * .3 : t); gl.uniform1f(U.N, P.glow); gl.uniform1f(U.P, P.print ? 1 : 0); gl.uniform1f(U.M, P.mode);
      gl.uniform3fv(U.cD, hex(P.deep)); gl.uniform3fv(U.cM, hex(P.water)); gl.uniform3fv(U.cL, hex(P.light)); gl.uniform3fv(U.cB, hex(P.bed));
      const a = new Float32Array(32); for (let i = 0; i < 8; i++) { const r = rips[i]; if (r && r.t < 1.5) a.set([r.x, r.y, r.t, r.p], i * 4); } gl.uniform4fv(U.rip, a); gl.uniform4f(U.lp, ...held); gl.uniform3f(U.W, ...P.sea);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
  };
})(window);
