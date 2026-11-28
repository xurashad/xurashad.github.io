import * as THREE from "three";

/**
 * Stylized game half-Lambert + velvet subsurface wrap lift + dual aurora Fresnel rim.
 */
export function applyFurRimShader(
  mat: THREE.MeshStandardMaterial,
  rimColorHex: string,
  rimStrength = 0.36
): THREE.MeshStandardMaterial {
  mat.customProgramCacheKey = () => `azurite-fur-velvet-${rimColorHex}-${rimStrength.toFixed(2)}`;
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uRimColor = { value: new THREE.Color(rimColorHex) };
    shader.uniforms.uRimOrchid = { value: new THREE.Color("#c084fc") };
    shader.uniforms.uRimStrength = { value: rimStrength };
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "void main() {",
        "uniform vec3 uRimColor;\nuniform vec3 uRimOrchid;\nuniform float uRimStrength;\nvoid main() {"
      )
      .replace(
        "#include <dithering_fragment>",
        `
        vec3 viewNormal = normalize(normal);
        vec3 viewDir = normalize(vViewPosition);
        float ndv = clamp(abs(dot(viewNormal, viewDir)), 0.0, 1.0);
        float furFresnel = pow(1.0 - ndv, 2.25);
        float velvetSheen = pow(1.0 - ndv, 1.35) * 0.08;
        float upMix = clamp(viewNormal.y * 0.5 + 0.5, 0.0, 1.0);
        vec3 dualRim = mix(uRimOrchid, uRimColor, upMix);
        float lum = dot(gl_FragColor.rgb, vec3(0.299, 0.587, 0.114));
        vec3 shadowTint = vec3(0.76, 0.74, 0.97);
        gl_FragColor.rgb = mix(gl_FragColor.rgb * 1.04 + shadowTint * 0.11, gl_FragColor.rgb, smoothstep(0.14, 0.72, lum));
        gl_FragColor.rgb += dualRim * (furFresnel * uRimStrength + velvetSheen);
        #include <dithering_fragment>
        `
      );
  };
  return mat;
}

/**
 * Lightweight Fresnel crystal iridescence across glacial ice, cyan, and amethyst.
 */
export function applyCrystalIridescenceShader(
  mat: THREE.MeshPhysicalMaterial,
  strength = 0.34
): THREE.MeshPhysicalMaterial {
  mat.customProgramCacheKey = () => `azurite-crystal-irid-${strength.toFixed(2)}`;
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uIridStrength = { value: strength };
    shader.fragmentShader = shader.fragmentShader
      .replace("void main() {", "uniform float uIridStrength;\nvoid main() {")
      .replace(
        "#include <dithering_fragment>",
        `
        vec3 cNormal = normalize(normal);
        vec3 cView = normalize(vViewPosition);
        float edge = 1.0 - clamp(abs(dot(cNormal, cView)), 0.0, 1.0);
        vec3 iceCol = vec3(0.88, 0.98, 1.0);
        vec3 cyanCol = vec3(0.22, 0.74, 0.97);
        vec3 orchidCol = vec3(0.75, 0.52, 0.99);
        vec3 prism = mix(cyanCol, orchidCol, smoothstep(0.15, 0.75, edge));
        prism = mix(prism, iceCol, pow(edge, 2.6));
        gl_FragColor.rgb += prism * pow(edge, 1.7) * uIridStrength;
        #include <dithering_fragment>
        `
      );
  };
  return mat;
}

/**
 * Procedural Studio & Aurora PMREM Environment Light Probe.
 */
export function applyStudioEnvironment(gl: THREE.WebGLRenderer, scene: THREE.Scene): () => void {
  const pmrem = new THREE.PMREMGenerator(gl);
  pmrem.compileEquirectangularShader();

  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color("#131b3a");

  const topPanelGeo = new THREE.PlaneGeometry(14, 14);
  const topPanelMat = new THREE.MeshBasicMaterial({ color: new THREE.Color("#f0f9ff"), side: THREE.DoubleSide });
  const topPanel = new THREE.Mesh(topPanelGeo, topPanelMat);
  topPanel.position.set(0, 6, 1.5);
  topPanel.rotation.x = Math.PI / 2;
  envScene.add(topPanel);

  const cyanGeo = new THREE.PlaneGeometry(9, 7);
  const cyanMat = new THREE.MeshBasicMaterial({ color: new THREE.Color("#38bdf8"), side: THREE.DoubleSide });
  const cyanPanel = new THREE.Mesh(cyanGeo, cyanMat);
  cyanPanel.position.set(-5.5, 2.2, 2);
  cyanPanel.rotation.y = Math.PI / 2.6;
  envScene.add(cyanPanel);

  const violetGeo = new THREE.PlaneGeometry(9, 7);
  const violetMat = new THREE.MeshBasicMaterial({ color: new THREE.Color("#a855f7"), side: THREE.DoubleSide });
  const violetPanel = new THREE.Mesh(violetGeo, violetMat);
  violetPanel.position.set(5.5, 2.0, 1.5);
  violetPanel.rotation.y = -Math.PI / 2.6;
  envScene.add(violetPanel);

  const pearlGeo = new THREE.PlaneGeometry(8, 6);
  const pearlMat = new THREE.MeshBasicMaterial({ color: new THREE.Color("#fef2f8"), side: THREE.DoubleSide });
  const pearlPanel = new THREE.Mesh(pearlGeo, pearlMat);
  pearlPanel.position.set(0, 1.4, 6.2);
  pearlPanel.rotation.y = Math.PI;
  envScene.add(pearlPanel);

  const floorGeo = new THREE.PlaneGeometry(14, 14);
  const floorMat = new THREE.MeshBasicMaterial({ color: new THREE.Color("#2e2459"), side: THREE.DoubleSide });
  const floorPanel = new THREE.Mesh(floorGeo, floorMat);
  floorPanel.position.set(0, -5.5, 0);
  floorPanel.rotation.x = -Math.PI / 2;
  envScene.add(floorPanel);

  const envRT = pmrem.fromScene(envScene, 0.035);
  scene.environment = envRT.texture;

  topPanelGeo.dispose();
  topPanelMat.dispose();
  cyanGeo.dispose();
  cyanMat.dispose();
  violetGeo.dispose();
  violetMat.dispose();
  pearlGeo.dispose();
  pearlMat.dispose();
  floorGeo.dispose();
  floorMat.dispose();

  return () => {
    scene.environment = null;
    envRT.dispose();
    pmrem.dispose();
  };
}
