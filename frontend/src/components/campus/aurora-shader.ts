export const auroraShader = `
uniform vec2 iResolution;
uniform float iTime;

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453);
}
float noise(vec2 p) {
  vec2 cell = floor(p), f = fract(p);
  f = f*f*(3.0-2.0*f);
  return mix(mix(hash(cell), hash(cell+vec2(1,0)), f.x),
             mix(hash(cell+vec2(0,1)), hash(cell+1.0), f.x), f.y);
}

vec3 polarSky(vec2 p, float t) {
  vec3 sky = mix(vec3(.18,.26,.34), vec3(.021,.039,.115),
                 smoothstep(.25,.94,p.y));
  for(int i=0; i<3; i++) {
    float k=float(i);
    float x=p.x + .085*sin(t*.27+k);
    float bend=sin(3.8*x+t*.24+k*.89)+.36*sin(8.1*x-t*.19+k);
    float lip=.57+.075*k+.12*bend+.085*x;
    float height=p.y-lip;
    float ray=noise(vec2(x*72.+4.*bend,t*.34+k));
    float fold=.5+.5*noise(vec2(10.*x+t*.26,k+8.));
    float curtain=exp(-max(height,0.)*(10.+4.6*ray)) *
                  smoothstep(-.045,.018,height) * fold * (.3+.7*ray);
    vec3 glow=mix(vec3(.15,.80,.65),vec3(.48,.41,.79),
                  smoothstep(.018,.19,height+.035*k));
    float halo=exp(-max(height,0.)*2.6)*smoothstep(-.1,.018,height)*fold;
    sky+=glow*curtain*(.78-.14*k);
    sky+=glow*halo*.075;
  }
  vec2 starGrid=p*175.;
  vec2 id=floor(starGrid);
  float distanceToStar=length(fract(starGrid)-vec2(hash(id+12.),hash(id+43.)));
  float star=(1.-smoothstep(.016,.145,distanceToStar))*step(.976,hash(id));
  sky+=vec3(.62,.76,.92)*star*smoothstep(.34,.62,p.y);
  sky+=vec3(.026,.042,.052)*smoothstep(.48,.9,p.y);
  return sky;
}

float hills(float x) {
  return .30+.08*noise(vec2(x*5.3,7.))+.036*noise(vec2(x*17.,29.))
         +.012*noise(vec2(x*45.,5.));
}

void main() {
  vec2 uv=gl_FragCoord.xy/iResolution;
  float x=(uv.x-.5)*iResolution.x/iResolution.y;
  float shore=.268;
  float depth=max(shore-uv.y,0.);
  float t=iTime;
  vec2 p=vec2(x,shore+abs(uv.y-shore));
  float waves=0.;
  if(uv.y<shore) {
    float scale=1./(.045+depth);
    waves=noise(vec2(x*scale*3.+t*.75,log(.045+depth)*97.-t*1.5));
    p.x+=(waves-.5)*(.015+.24*depth);
    p.y=shore+depth*1.8+(waves-.5)*(.016+.15*depth);
  }
  vec3 color=polarSky(p,t);
  float haze=exp(-pow((uv.y-.288)/.06,2.));
  color+=vec3(.032,.065,.075)*haze;
  float ridge=hills(p.x);
  float frost=noise(vec2(p.x*100.,p.y*130.));
  vec3 mountains=mix(vec3(.073,.12,.18),vec3(.30,.37,.44),
      smoothstep(.25,.9,.42+12.*(hills(p.x-.008)-ridge)+.32*frost)
      *smoothstep(-.06,0.,p.y-ridge));
  color=mix(color,mountains,1.-smoothstep(ridge-.001,ridge+.001,p.y));
  float bank=.276+.036*noise(vec2(p.x*6.,23.));
  float tree=(1.-abs(fract(p.x*162.)*2.-1.))*.012;
  color=mix(color,vec3(.03,.087,.105),1.-smoothstep(bank+tree-.001,bank+tree+.001,p.y));
  if(uv.y<shore) color=color*vec3(.66,.79,.85)+vec3(.012,.022,.034)*waves;
  gl_FragColor=vec4(color,1.);
}
`;
