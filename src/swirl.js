// The ballroom gives her its gown: as she comes in and the skirt opens, faint gold dust rises about her in two ribbons, from the hem to the shoulders, once round and a half, and thins out over her head.
import * as THREE from 'three'

const LAST = 6.2, FROM = 250.2, AGAIN = 244      // seconds it takes; where it begins, in metres along the path, and how far back she has to go before it can begin again
/** dots: how world.js draws points of light; star: the glint they are made of */
export function createSwirl(dots, star, count) {
  const seed = Array.from({ length: count * 4 }, Math.random), map = new THREE.CanvasTexture(star)
  const dust = dots(count, 'vec4 s=texture2D(map,gl_PointCoord);gl_FragColor=vec4(vC.rgb*s.rgb*s.a,1.);', `attribute vec4 sd;uniform float uGo;void main(){
    float arm=step(.5,sd.y),born=sd.x*.56,u=clamp((uGo-born)/(.30+.14*sd.w),0.,1.),up=u*u*(3.-2.*u)*.35+u*.65;
    float a=arm*3.1416+up*9.6+sd.x*5.2+(sd.z-.5)*.9,r=mix(.74,.40,smoothstep(0.,.75,up))+.16*smoothstep(.7,1.,up)+(sd.w-.5)*.16;
    vec3 p=position+vec3(cos(a)*r,.10+1.62*up+(sd.z-.5)*.16+.03*sin(uTime*1.7+sd.w*30.),sin(a)*r);
    vec4 m=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*m;float big=step(.88,fract(sd.w*7.3));
    vC=vec4(vec3(1.,.74,.36)*uAmt*smoothstep(0.,.16,u)*(1.-smoothstep(.62,1.,u))*(.55+.45*sin(uTime*4.+sd.z*40.)),1.);
    gl_PointSize=u<=0.||u>=1.?0.:uPx*(.045+.045*sd.z+.075*big)/max(-m.z,.1);}`, THREE.AdditiveBlending, { sd: seed })
  dust.material.uniforms.map = { value: map }; dust.material.uniforms.uGo = { value: 0 }; dust.material.uniforms.uAmt.value = .8; dust.visible = false; dust.renderOrder = 4
  let t = 9, ready = true
  /** p: where she stands */
  return { dust, update(dt, y, p, still) {
    if (y < AGAIN) ready = true; else if (y > FROM && ready) { ready = false; if (y < 275) t = 0 }
    t += dt; dust.visible = t < LAST && !still; if (!dust.visible) return
    dust.material.uniforms.uGo.value = t / LAST; dust.position.copy(p) } }
}
