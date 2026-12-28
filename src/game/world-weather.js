import * as THREE from 'three';

export function addNightSky(group, opts = {}) {
  const { stars = 620, aurora = false } = opts;
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(185, 32, 16),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: {
        top: { value: new THREE.Color(aurora ? 0x07142d : 0x080d2d) },
        mid: { value: new THREE.Color(aurora ? 0x122e55 : 0x171945) },
        horizon: { value: new THREE.Color(aurora ? 0x263f69 : 0x32265a) },
      },
      vertexShader: 'varying vec3 vWorld;void main(){vec4 w=modelMatrix*vec4(position,1.0);vWorld=normalize(w.xyz);gl_Position=projectionMatrix*viewMatrix*w;}',
      fragmentShader: 'uniform vec3 top;uniform vec3 mid;uniform vec3 horizon;varying vec3 vWorld;void main(){float h=clamp(vWorld.y*.72+.18,0.0,1.0);vec3 c=mix(horizon,mid,smoothstep(.0,.5,h));c=mix(c,top,smoothstep(.48,1.,h));gl_FragColor=vec4(c,1.);}',
    }),
  );
  group.add(sky);

  const positions = new Float32Array(stars * 3);
  const colors = new Float32Array(stars * 3);
  for (let i = 0; i < stars; i++) {
    const u = Math.random();
    const v = Math.random();
    const theta = u * Math.PI * 2;
    const phi = Math.acos(2 * v - 1);
    const r = 165;
    positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    positions[i * 3 + 1] = Math.abs(r * Math.cos(phi) * 0.72);
    positions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
    const warm = i % 9 === 0;
    colors[i * 3] = warm ? 1 : 0.72;
    colors[i * 3 + 1] = warm ? 0.86 : 0.82;
    colors[i * 3 + 2] = 1;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const starField = new THREE.Points(geo, new THREE.PointsMaterial({
    size: 0.55, vertexColors: true, transparent: true, opacity: 0.95,
    depthWrite: false, blending: THREE.AdditiveBlending,
  }));
  group.add(starField);

  let auroraMesh = null;
  if (aurora) {
    auroraMesh = new THREE.Mesh(
      new THREE.SphereGeometry(150, 48, 24, 0, Math.PI * 2, 0, Math.PI * 0.52),
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        transparent: true,
        fog: false,
        uniforms: { time: { value: 0 } },
        vertexShader: 'varying vec3 vPos;void main(){vPos=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
        fragmentShader: 'uniform float time;varying vec3 vPos;void main(){float wave=sin(vPos.x*7.0+time*.22)*.5+sin(vPos.z*5.0-time*.16)*.5;float band=smoothstep(.05,.28,vPos.y+wave*.09)*smoothstep(.72,.38,vPos.y);vec3 c=mix(vec3(.12,.9,.55),vec3(.55,.25,1.),clamp(vPos.x*.5+.5,0.,1.));gl_FragColor=vec4(c,band*.48);}',
      }),
    );
    auroraMesh.position.y = 18;
    auroraMesh.rotation.z = -0.12;
    group.add(auroraMesh);
  }

  return {
    sky,
    starField,
    auroraMesh,
    update(time) {
      starField.material.opacity = 0.82 + Math.sin(time * 0.9) * 0.12;
      starField.rotation.y += 0.00008;
      if (auroraMesh) auroraMesh.material.uniforms.time.value = time;
    },
  };
}

