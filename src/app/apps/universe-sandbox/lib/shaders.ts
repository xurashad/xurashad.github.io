// Upgraded GLSL shaders for Universe Sandbox WebGL2 Renderer

export const PLANET_VERT = `
  #include <common>
  #include <logdepthbuf_pars_vertex>
  varying vec2 vUv;
  varying vec3 vNormalWorld;
  varying vec3 vPosWorld;
  varying vec3 vLocalPos;
  varying vec3 vTangentWorld;
  varying vec3 vBitangentWorld;
  uniform float uOblateness;

  void main() {
    vUv = uv;
    vec3 p = position;
    p.y *= (1.0 - clamp(uOblateness, 0.0, 0.45));
    vLocalPos = p;
    vec4 wp = modelMatrix * vec4(p, 1.0);
    vPosWorld = wp.xyz;
    vNormalWorld = normalize(mat3(modelMatrix) * normalize(vec3(normal.x, normal.y / max(0.55, 1.0 - uOblateness), normal.z)));
    vec3 upRef = abs(vNormalWorld.y) < 0.99 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
    vTangentWorld = normalize(cross(upRef, vNormalWorld));
    vBitangentWorld = cross(vNormalWorld, vTangentWorld);
    gl_Position = projectionMatrix * viewMatrix * wp;
    #include <logdepthbuf_vertex>
  }
`;

export const PLANET_FRAG = `
  precision highp float;
  #include <common>
  #include <logdepthbuf_pars_fragment>
  varying vec2 vUv;
  varying vec3 vNormalWorld;
  varying vec3 vPosWorld;
  varying vec3 vLocalPos;
  varying vec3 vTangentWorld;
  varying vec3 vBitangentWorld;

  uniform sampler2D uSurfaceMap;
  uniform sampler2D uDataMap; // R=elev, G=cityLights, B=oceanMask, A=magmaMask
  uniform sampler2D uHeroMap;
  uniform sampler2D uHeroDataMap;
  uniform float uUseHero;
  uniform vec3 uStarPositions[4];
  uniform vec3 uStarColors[4];
  uniform float uStarRadii[4];
  uniform int uStarCount;
  uniform vec4 uOccluders[2]; // xyz=posWorld, w=radiusWorld
  uniform int uOccluderCount;
  uniform float uEclipseEnabled;
  uniform vec4 uRingParams; // x=innerRWorld, y=outerRWorld, z=gap1, w=opacity
  uniform vec3 uRingNormal;
  uniform vec3 uPlanetPosWorld;
  uniform float uRingStyle;
  uniform vec3 uAtmColor;
  uniform float uAtmDensity;
  uniform float uImpactGlow;
  uniform float uCityIntensity;
  uniform float uShowCityLights;
  uniform float uCutawayEnabled;
  uniform float uCutawayAngle;
  uniform float uIronFrac;
  uniform float uWaterFrac;
  uniform float uTempMeanK;
  uniform float uWaterPresence;
  uniform float uTime;
  uniform float uSpectralMode; // 0=vis, 1=IR, 2=UV, 3=Xray, 4=Gamma, 5=Radio, 6=GW
  uniform float uExposureBoost;
  uniform float uAmbientLight;
  uniform float uSurfaceDetail;
  uniform float uRoughness;
  uniform float uIsGasGiant;
  uniform float uCloudCoverage;
  uniform float uCloudAngle;
  uniform float uHasDynamo;
  uniform float uShowAuroras;
  uniform float uBumpStrength;
  uniform float uSeismicPhase;
  uniform vec3 uImpactLocalDir;
  uniform vec3 uSeismicOrigin;

  float pHash(vec3 p) {
    p = fract(p * 0.3183099 + 0.13);
    p *= 17.0;
    return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
  }

  float pNoise(vec3 x) {
    vec3 i = floor(x);
    vec3 f = fract(x);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(mix(pHash(i + vec3(0,0,0)), pHash(i + vec3(1,0,0)), f.x),
          mix(pHash(i + vec3(0,1,0)), pHash(i + vec3(1,1,0)), f.x), f.y),
      mix(mix(pHash(i + vec3(0,0,1)), pHash(i + vec3(1,0,1)), f.x),
          mix(pHash(i + vec3(0,1,1)), pHash(i + vec3(1,1,1)), f.x), f.y), f.z
    );
  }

  float pFbm(vec3 p) {
    float s = 0.0;
    float a = 0.5;
    for (int i = 0; i < 3; i++) {
      s += a * pNoise(p);
      p *= 2.09;
      a *= 0.5;
    }
    return s;
  }

  float cloudShadowNoise(vec3 lp) {
    float ca = cos(uCloudAngle);
    float sa = sin(uCloudAngle);
    vec3 cp = vec3(lp.x * ca - lp.z * sa, lp.y, lp.x * sa + lp.z * ca);
    vec3 warp = vec3(
      pFbm(cp * 3.2 + vec3(uTime * 0.008, 0.0, uTime * 0.006)),
      pFbm(cp * 3.2 + vec3(2.4, uTime * 0.005, 1.3)),
      pFbm(cp * 3.2 + vec3(4.1, 1.7, -uTime * 0.007))
    );
    float dryBelt = exp(-pow((abs(cp.y) - 0.39) / 0.15, 2.0));
    float f = 0.54 * pFbm(cp * 4.8 + (warp - 0.5) * 1.9 + vec3(uTime * 0.01, 0.0, 0.0))
            + 0.46 * pFbm(cp * 10.5 + vec3(sin(cp.y * 5.0) * 0.45, 0.0, 0.0))
            - dryBelt * 0.11;
    return smoothstep(0.51, 0.78, f);
  }

  // Physically inspired Oren-Nayar rough surface reflectance for dusty/rocky regolith
  float orenNayar(vec3 N, vec3 L, vec3 V, float rough) {
    float ndotl = max(dot(N, L), 0.0);
    if (ndotl <= 0.0) return 0.0;
    float r2 = rough * rough;
    float A = 1.0 - 0.5 * (r2 / (r2 + 0.33));
    float B = 0.45 * (r2 / (r2 + 0.09));
    float ndotv = max(dot(N, V), 0.0);
    vec3 lProj = L - N * ndotl;
    vec3 vProj = V - N * ndotv;
    float cosPhi = dot(lProj, vProj) / max(1e-4, length(lProj) * length(vProj));
    float sinAlpha = sqrt(max(0.0, 1.0 - pow(min(ndotl, ndotv), 2.0)));
    float tanBeta = sqrt(max(0.0, 1.0 - pow(max(ndotl, ndotv), 2.0))) / max(0.08, max(ndotl, ndotv));
    return ndotl * (A + B * max(0.0, cosPhi) * sinAlpha * tanBeta);
  }

  // Analytical ray-sphere penumbra/umbra eclipse attenuation + coppery Rayleigh lunar eclipse tint
  vec3 computeEclipseFactor(vec3 fragPos, vec3 starPos, float starRadius) {
    if (uEclipseEnabled < 0.5 || uOccluderCount <= 0) return vec3(1.0);
    vec3 toStar = starPos - fragPos;
    float dStar = length(toStar);
    if (dStar < 1e-5) return vec3(1.0);
    vec3 rayDir = toStar / dStar;
    float starAng = max(0.001, starRadius / dStar);
    vec3 atten = vec3(1.0);

    for (int k = 0; k < 2; k++) {
      if (k >= uOccluderCount) break;
      vec3 occPos = uOccluders[k].xyz;
      float occRad = uOccluders[k].w;
      if (occRad <= 0.0) continue;
      vec3 toOcc = occPos - fragPos;
      float t = dot(toOcc, rayDir);
      if (t <= 0.0 || t >= dStar) continue;
      float perp = length(toOcc - rayDir * t);
      float occAng = occRad / t;
      float angSep = perp / t;
      float shadow = smoothstep(max(0.0, occAng - starAng), occAng + starAng, angSep);
      vec3 umbraTint = mix(vec3(0.18, 0.04, 0.02), vec3(1.0), shadow);
      atten *= umbraTint;
    }
    return atten;
  }

  // Ray-ring-plane intersection shadow cast onto parent planet's cloud tops / surface
  float computeRingShadowFactor(vec3 fragPos, vec3 rayDir) {
    if (uEclipseEnabled < 0.5 || uRingParams.w <= 0.01) return 1.0;
    float denom = dot(rayDir, uRingNormal);
    if (abs(denom) < 0.001) return 1.0;
    float tHit = dot(uPlanetPosWorld - fragPos, uRingNormal) / denom;
    if (tHit <= 0.0005) return 1.0;
    vec3 hitPos = fragPos + rayDir * tHit;
    float rHit = length(hitPos - uPlanetPosWorld);
    if (rHit < uRingParams.x || rHit > uRingParams.y) return 1.0;

    float t = (rHit - uRingParams.x) / max(1e-5, uRingParams.y - uRingParams.x);
    float band = 1.0;
    if (uRingStyle < 0.5) {
      // Saturn/Ice: C ring faint, B ring dense, Cassini clear gap, A ring medium, Encke gap
      float cRing = smoothstep(0.0, 0.24, t) * 0.28;
      float bRing = smoothstep(0.21, 0.27, t) * (1.0 - smoothstep(0.545, 0.575, t)) * 0.96;
      float cassini = smoothstep(0.0, 0.018, abs(t - uRingParams.z) - 0.025);
      float aRing = smoothstep(0.60, 0.64, t) * (1.0 - smoothstep(0.91, 0.96, t)) * 0.65;
      float fine = 0.72 + 0.28 * sin(t * 140.0);
      band = max(cRing, max(bRing, aRing)) * cassini * fine;
    } else if (uRingStyle < 1.5) {
      // Uranus narrow dark ringlets
      band = 0.32 * pow(max(0.0, sin(t * 58.0)), 6.0);
    } else {
      band = 0.14 * sin(t * 3.14159265);
    }
    return 1.0 - clamp(band * uRingParams.w * 0.84, 0.0, 0.85);
  }

  void main() {
    vec3 geomN = normalize(vNormalWorld);
    vec3 V = normalize(cameraPosition - vPosWorld);
    vec3 texCol = uUseHero > 0.5 ? texture2D(uHeroMap, vUv).rgb : texture2D(uSurfaceMap, vUv).rgb;
    vec4 dataSample = uUseHero > 0.5 ? texture2D(uHeroDataMap, vUv) : texture2D(uDataMap, vUv);

    // Dynamic thermal climate feedback even on high-res hero textures
    float oceanMask = dataSample.b;
    if (uUseHero > 0.5 && uWaterPresence > 0.005) {
      if (uTempMeanK < 252.0) {
        float freezeMix = clamp((252.0 - uTempMeanK) / 55.0, 0.0, 0.92);
        texCol = mix(texCol, vec3(0.88, 0.93, 0.99), freezeMix);
        oceanMask *= (1.0 - freezeMix);
      } else if (uTempMeanK > 385.0 && oceanMask > 0.5) {
        float boilMix = clamp((uTempMeanK - 385.0) / 140.0, 0.0, 1.0);
        texCol = mix(texCol, vec3(0.52, 0.36, 0.24), boilMix);
        oceanMask *= (1.0 - boilMix);
      }
    }

    vec3 lp = normalize(vLocalPos);
    if (uIsGasGiant > 0.5 && uUseHero > 0.5 && uSurfaceDetail > 0.02) {
      float zonal = pFbm(vec3(lp.x * 7.5 + sin(lp.y * 14.0) * 0.55 + uTime * 0.03, lp.y * 24.0, lp.z * 7.5 + uTime * 0.02));
      float microSwirl = pFbm(vec3(lp.x * 22.0 + zonal * 1.4, lp.y * 52.0, lp.z * 22.0 - uTime * 0.04));
      texCol *= 0.90 + (0.09 * zonal + 0.11 * microSwirl) * clamp(uSurfaceDetail, 0.0, 1.8);
    } else if (uIsGasGiant < 0.5 && uSurfaceDetail > 0.02) {
      float fineGrit = pFbm(lp * 46.0) * 0.62 + pNoise(lp * 115.0) * 0.38;
      float regolithMod = (fineGrit - 0.5) * 0.16 * clamp(uSurfaceDetail, 0.0, 1.8) * (1.0 - oceanMask * 0.85);
      texCol = clamp(texCol * (1.0 + regolithMod), 0.0, 1.0);
    }

    // Finite-difference elevation bump normal perturbation + GPU micro-relief for close-up crispness
    vec2 du = uUseHero > 0.5 ? vec2(1.0 / 1024.0, 0.0) : vec2(1.0 / 192.0, 0.0);
    vec2 dv = uUseHero > 0.5 ? vec2(0.0, 1.0 / 512.0) : vec2(0.0, 1.0 / 96.0);
    float hL = uUseHero > 0.5 ? texture2D(uHeroDataMap, vUv - du).r : texture2D(uDataMap, vUv - du).r;
    float hR = uUseHero > 0.5 ? texture2D(uHeroDataMap, vUv + du).r : texture2D(uDataMap, vUv + du).r;
    float hD = uUseHero > 0.5 ? texture2D(uHeroDataMap, vUv - dv).r : texture2D(uDataMap, vUv - dv).r;
    float hU = uUseHero > 0.5 ? texture2D(uHeroDataMap, vUv + dv).r : texture2D(uDataMap, vUv + dv).r;
    float bumpAmp = uBumpStrength * (1.0 - oceanMask * 0.88);
    float microC = pFbm(lp * 54.0);
    float microDx = (pFbm(lp * 54.0 + vec3(0.06, 0.0, 0.0)) - microC) * 0.55;
    float microDz = (pFbm(lp * 54.0 + vec3(0.0, 0.0, 0.06)) - microC) * 0.55;
    float microAmp = (1.0 - uIsGasGiant * 0.92) * clamp(uSurfaceDetail, 0.0, 2.0) * (1.0 - oceanMask * 0.72) * 1.4;
    if (oceanMask > 0.45) {
      float waveC = pNoise(lp * 78.0 + vec3(uTime * 0.25, 0.0, uTime * 0.18));
      microDx += (pNoise(lp * 78.0 + vec3(0.08 + uTime * 0.25, 0.0, uTime * 0.18)) - waveC) * 0.45;
      microDz += (pNoise(lp * 78.0 + vec3(uTime * 0.25, 0.0, 0.08 + uTime * 0.18)) - waveC) * 0.45;
      microAmp = max(microAmp, 0.28 * clamp(uSurfaceDetail, 0.0, 1.5));
    }
    vec3 N = normalize(
      geomN +
      ((hL - hR) * bumpAmp - microDx * microAmp) * vTangentWorld +
      ((hD - hU) * bumpAmp - microDz * microAmp) * vBitangentWorld
    );

    // Optional live 3D Interior Cutaway wedge slice
    if (uCutawayEnabled > 0.5) {
      float ang = atan(vLocalPos.z, vLocalPos.x);
      float diff = abs(mod(ang - uCutawayAngle + 3.14159265, 6.2831853) - 3.14159265);
      if (diff < 1.15 && vLocalPos.y > -0.28) {
        float coreR = clamp(0.26 + uIronFrac * 0.45, 0.22, 0.62);
        float shellCoord = clamp(abs(vLocalPos.y) * 0.65 + (1.15 - diff) * 0.48, 0.0, 1.0);
        vec3 innerCol = shellCoord < coreR * 0.55
          ? vec3(1.0, 0.94, 0.72)
          : shellCoord < coreR
            ? vec3(1.0, 0.72, 0.22)
            : shellCoord < 0.82
              ? vec3(0.86, 0.28, 0.08)
              : uWaterFrac > 0.08
                ? vec3(0.14, 0.64, 0.96)
                : vec3(0.45, 0.42, 0.48);
        float stripe = 0.9 + 0.1 * sin(shellCoord * 38.0 - uTime * 2.2);
        gl_FragColor = vec4(innerCol * stripe, 1.0);
        #include <logdepthbuf_fragment>
        return;
      }
    }

    vec3 totalLight = vec3(0.005, 0.008, 0.014) + vec3(0.86, 0.91, 1.0) * uAmbientLight;
    float maxNight = 1.0;

    if (uStarCount == 0) {
      totalLight = vec3(0.92);
      maxNight = 0.0;
    } else {
      float cloudShad = (uCloudCoverage > 0.08 && uIsGasGiant < 0.5 && uSpectralMode < 0.5)
        ? 1.0 - cloudShadowNoise(lp) * uCloudCoverage * 0.34
        : 1.0;
      for (int i = 0; i < 4; i++) {
        if (i >= uStarCount) break;
        vec3 L = normalize(uStarPositions[i] - vPosWorld);
        float ndotl = dot(N, L);
        float diffuse = uRoughness > 0.35
          ? orenNayar(N, L, V, clamp(uRoughness, 0.0, 1.0))
          : max(ndotl, 0.0);
        vec3 eclipse = computeEclipseFactor(vPosWorld, uStarPositions[i], uStarRadii[i]);
        float ringShad = i == 0 ? computeRingShadowFactor(vPosWorld, L) : 1.0;
        vec3 directAttn = eclipse * ringShad * (i == 0 ? cloudShad : 1.0);
        // Atmospheric Rayleigh warm twilight wrap along terminator
        float twilight = smoothstep(-0.16, 0.14, ndotl) * (1.0 - smoothstep(0.04, 0.34, ndotl)) * clamp(uAtmDensity, 0.0, 1.0);
        vec3 twilightTint = vec3(1.0, 0.48, 0.20) * twilight * 0.30;
        totalLight += (uStarColors[i] * diffuse * 1.18 + twilightTint) * directAttn;
        maxNight = min(maxNight, 1.0 - smoothstep(-0.08, 0.22, ndotl));

        // Realistic Fresnel ocean sun-glint + sky reflection
        if (oceanMask > 0.45 && uSpectralMode < 0.5) {
          vec3 H = normalize(L + V);
          float specSharp = pow(max(dot(N, H), 0.0), 110.0) * 0.78;
          float specBroad = pow(max(dot(N, H), 0.0), 22.0) * 0.14;
          float fresOcean = pow(1.0 - max(dot(N, V), 0.0), 4.5) * 0.18;
          totalLight += uStarColors[i] * (specSharp + specBroad + fresOcean) * max(ndotl, 0.0) * directAttn;
        }
      }
    }

    vec3 col = texCol * totalLight;

    // Crisp sparkling night-side metropolitan lights sampled from dataSample.g
    if (uShowCityLights > 0.5 && uCityIntensity > 0.02 && uSpectralMode < 0.5) {
      float cityVal = dataSample.g;
      if (cityVal > 0.03) {
        float cityWeb = smoothstep(0.22, 0.80, pNoise(lp * 185.0)) * 0.72 + 0.45;
        vec3 cityTint = mix(vec3(1.0, 0.64, 0.22), vec3(1.0, 0.90, 0.65), cityVal);
        col += cityTint * maxNight * cityVal * cityWeb * 1.55;
      }
    }

    // Localized incandescent magma impact crater + antipodal/global melt + 3D spherical P/S seismic wavefronts
    float liveMagma = max(dataSample.a, texture2D(uDataMap, vUv).a);
    vec3 localDir = normalize(vLocalPos);
    if (uImpactGlow > 0.01 || liveMagma > 0.5) {
      float magmaPattern = 0.5 + 0.5 * sin(vLocalPos.x * 18.0 + uTime * 3.0) * cos(vLocalPos.z * 18.0 - uTime * 2.0);
      float impCos = clamp(dot(localDir, normalize(uImpactLocalDir)), -1.0, 1.0);
      float impAng = acos(impCos);
      float spotMask = smoothstep(0.68, 0.06, impAng);
      float crackRing = smoothstep(0.08, 0.0, abs(impAng - 0.38)) * (0.4 + 0.6 * magmaPattern);
      float hotMix = max(liveMagma * 0.68, max(spotMask * uImpactGlow * 1.4, uImpactGlow * 0.35 + crackRing * uImpactGlow));
      vec3 lavaCol = mix(vec3(1.0, 0.32, 0.04), vec3(1.0, 0.92, 0.68), spotMask * uImpactGlow);
      col += lavaCol * hotMix * (0.55 + 0.45 * magmaPattern);
    }
    if (uSeismicPhase > 0.01 && uSeismicPhase < 0.99) {
      float sAng = acos(clamp(dot(localDir, normalize(uSeismicOrigin)), -1.0, 1.0));
      float pFront = uSeismicPhase * 3.14159265;
      float sFront = uSeismicPhase * 1.95;
      float pWave = exp(-pow((sAng - pFront) / 0.055, 2.0)) * (1.0 - uSeismicPhase * 0.65);
      float sWave = exp(-pow((sAng - sFront) / 0.08, 2.0)) * (1.0 - uSeismicPhase * 0.5);
      col += vec3(0.15, 0.92, 1.0) * pWave * 1.35 + vec3(1.0, 0.55, 0.14) * sWave * 0.95;
    }

    // Polar Auroral Ovals (green oxygen / magenta nitrogen curtains on magnetized atmospheres)
    if (uShowAuroras > 0.5 && uHasDynamo > 0.5 && uAtmDensity > 0.12 && uSpectralMode < 0.5) {
      float absLat = abs(localDir.y);
      float oval = exp(-pow((absLat - 0.925) / 0.038, 2.0));
      if (oval > 0.02) {
        float az = atan(localDir.z, localDir.x);
        float curtain = 0.5 + 0.5 * sin(az * 7.0 + uTime * 0.85 + pFbm(lp * 9.0 + uTime * 0.12) * 5.0);
        float shimmer = pFbm(lp * 16.0 + vec3(uTime * 0.25, uTime * 0.14, -uTime * 0.2));
        float auroraMask = oval * pow(curtain, 1.4) * (0.35 + 0.95 * shimmer) * (0.35 + 0.85 * maxNight);
        vec3 auroraBase = uIsGasGiant > 0.5 ? vec3(0.22, 0.78, 1.0) : vec3(0.16, 0.96, 0.52);
        vec3 auroraUpper = vec3(0.68, 0.28, 0.96);
        vec3 auroraCol = mix(auroraBase, auroraUpper, smoothstep(0.35, 0.85, shimmer));
        col += auroraCol * auroraMask * 0.85;
      }
    }

    // Rayleigh / Mie aerial perspective + Fresnel atmospheric limb scattering
    float ndotv = max(dot(geomN, V), 0.0);
    float fresnel = pow(1.0 - ndotv, 3.6);
    float aerialHaze = pow(1.0 - ndotv, 2.5) * clamp(uAtmDensity, 0.0, 1.0) * (1.0 - maxNight * 0.86);
    vec3 atmTint = uSpectralMode > 1.5 && uSpectralMode < 2.5 ? vec3(0.45, 0.55, 1.0) : uAtmColor;
    if (uSpectralMode < 0.5 && uIsGasGiant < 0.5) {
      col = mix(col, atmTint * 0.86, clamp(aerialHaze * 0.38, 0.0, 0.42));
    }
    col += atmTint * fresnel * clamp(uAtmDensity, 0.0, 1.2) * (0.25 + 0.75 * (1.0 - maxNight * 0.78)) * 0.82;

    if (uSpectralMode > 0.5 && uSpectralMode < 1.5) {
      col = mix(col, texCol, 0.78) + vec3(0.16, 0.03, 0.01);
    } else if (uSpectralMode >= 4.5 && uSpectralMode < 5.5) {
      col += vec3(0.0, 0.55, 0.65) * dataSample.g * 0.8;
    }

    col *= uExposureBoost;
    gl_FragColor = vec4(col, 1.0);
    #include <logdepthbuf_fragment>
  }
`;

export const ATMO_SHELL_VERT = `
  #include <common>
  #include <logdepthbuf_pars_vertex>
  varying vec3 vNormalWorld;
  varying vec3 vPosWorld;
  uniform float uOblateness;

  void main() {
    vec3 p = position;
    p.y *= (1.0 - clamp(uOblateness, 0.0, 0.45));
    vec4 wp = modelMatrix * vec4(p, 1.0);
    vPosWorld = wp.xyz;
    vNormalWorld = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * wp;
    #include <logdepthbuf_vertex>
  }
`;

export const ATMO_SHELL_FRAG = `
  precision highp float;
  #include <common>
  #include <logdepthbuf_pars_fragment>
  varying vec3 vNormalWorld;
  varying vec3 vPosWorld;

  uniform vec3 uStarPositions[4];
  uniform vec3 uStarColors[4];
  uniform int uStarCount;
  uniform vec3 uAtmColor;
  uniform float uAtmDensity;
  uniform float uExposureBoost;

  void main() {
    vec3 N = normalize(vNormalWorld);
    vec3 V = normalize(cameraPosition - vPosWorld);
    // BackSide shell: outer halo hugs limb with Rayleigh blue & warm twilight terminator
    float rim = pow(clamp(1.0 - abs(dot(N, V)), 0.0, 1.0), 3.0);
    float day = 0.06;
    float terminator = 0.0;
    if (uStarCount == 0) {
      day = 0.85;
    } else {
      for (int i = 0; i < 4; i++) {
        if (i >= uStarCount) break;
        vec3 L = normalize(uStarPositions[i] - vPosWorld);
        float nl = dot(-N, L);
        day = max(day, smoothstep(-0.28, 0.45, nl));
        terminator = max(terminator, exp(-pow((nl + 0.05) / 0.22, 2.0)));
      }
    }
    vec3 limbCol = mix(uAtmColor, vec3(1.0, 0.52, 0.24), terminator * 0.42);
    float alpha = rim * day * clamp(uAtmDensity * 0.72, 0.05, 0.78);
    gl_FragColor = vec4(limbCol * (0.85 + 0.65 * day) * uExposureBoost, alpha);
    #include <logdepthbuf_fragment>
  }
`;

export const PLANET_CLOUD_FRAG = `
  precision highp float;
  #include <common>
  #include <logdepthbuf_pars_fragment>
  varying vec2 vUv;
  varying vec3 vNormalWorld;
  varying vec3 vPosWorld;
  varying vec3 vLocalPos;

  uniform vec3 uStarPositions[4];
  uniform vec3 uStarColors[4];
  uniform int uStarCount;
  uniform vec3 uCloudColor;
  uniform float uCloudOpacity;
  uniform float uTime;
  uniform float uAmbientLight;
  uniform float uExposureBoost;

  float hash(vec3 p) {
    p = fract(p * 0.3183099 + 0.1);
    p *= 17.0;
    return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
  }

  float noise(vec3 x) {
    vec3 i = floor(x);
    vec3 f = fract(x);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(mix(hash(i + vec3(0,0,0)), hash(i + vec3(1,0,0)), f.x),
          mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
      mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x),
          mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z
    );
  }

  float fbmCloud(vec3 p) {
    float s = 0.0;
    float a = 0.5;
    for (int i = 0; i < 4; i++) {
      s += a * noise(p);
      p *= 2.06;
      a *= 0.5;
    }
    return s;
  }

  void main() {
    vec3 N = normalize(vNormalWorld);
    vec3 cp = normalize(vLocalPos);
    // Domain-warped cyclonic swirl, mid-latitude fronts & clear subtropical windows
    vec3 warp = vec3(
      fbmCloud(cp * 3.2 + vec3(uTime * 0.008, 0.0, uTime * 0.006)),
      fbmCloud(cp * 3.2 + vec3(2.4, uTime * 0.005, 1.3)),
      fbmCloud(cp * 3.2 + vec3(4.1, 1.7, -uTime * 0.007))
    );
    float dryBelt = exp(-pow((abs(cp.y) - 0.39) / 0.15, 2.0));
    float band = 0.50 * fbmCloud(cp * 4.8 + (warp - 0.5) * 1.9 + vec3(uTime * 0.01, 0.0, 0.0))
               + 0.34 * fbmCloud(cp * 10.5 + vec3(sin(cp.y * 5.0) * 0.45, 0.0, 0.0))
               + 0.16 * noise(cp * 24.0 + warp * 2.4)
               - dryBelt * 0.11;
    float cloudMask = smoothstep(0.51, 0.78, band) * uCloudOpacity;
    if (cloudMask < 0.025) discard;

    vec3 light = vec3(0.01) + vec3(0.75, 0.85, 1.0) * uAmbientLight;
    if (uStarCount == 0) {
      light = vec3(1.05);
    } else {
      for (int i = 0; i < 4; i++) {
        if (i >= uStarCount) break;
        vec3 L = normalize(uStarPositions[i] - vPosWorld);
        float rawNdl = dot(N, L);
        float ndotl = smoothstep(-0.08, 0.24, rawNdl);
        float sunset = exp(-pow((rawNdl - 0.01) / 0.14, 2.0));
        vec3 tint = mix(vec3(1.12), vec3(1.0, 0.60, 0.36), sunset * 0.52);
        light += uStarColors[i] * tint * ndotl;
      }
    }
    gl_FragColor = vec4(uCloudColor * light * uExposureBoost, clamp(cloudMask, 0.0, 0.92));
    #include <logdepthbuf_fragment>
  }
`;

export const PLANET_RING_FRAG = `
  precision highp float;
  #include <common>
  #include <logdepthbuf_pars_fragment>
  varying vec3 vLocalPos;
  varying vec3 vPosWorld;
  uniform vec3 uRingColor;
  uniform float uOpacity;
  uniform float uInnerNorm;
  uniform float uOuterNorm;
  uniform float uGap1;
  uniform float uGap2;
  uniform float uTime;
  uniform float uRingStyle; // 0=saturn/ice, 1=uranus, 2=jupiter, 3=neptune
  uniform float uPlanetOblateness;
  uniform vec3 uPlanetPosWorld;
  uniform float uPlanetRadiusWorld;
  uniform vec3 uStarPosWorld;
  uniform float uStarRadiusWorld;

  void main() {
    float r = length(vLocalPos.xz);
    float t = (r - uInnerNorm) / max(0.001, uOuterNorm - uInnerNorm);
    if (t < 0.0 || t > 1.0) discard;

    float az = atan(vLocalPos.z, vLocalPos.x) - uTime * 0.38 / pow(max(1.0, r), 1.5);
    float shimmer = 0.94 + 0.06 * sin(az * 18.0 + t * 110.0);

    vec3 radialTint = uRingColor;
    float radialDensity = 0.0;

    if (uRingStyle < 0.5) {
      // Saturn & Icy Multi-Band Rings: C ring (dusky/thin), B ring (bright/dense), Cassini gap, A ring, Encke gap, F ring
      float cRing = smoothstep(0.02, 0.09, t) * (1.0 - smoothstep(0.22, 0.26, t)) * 0.28;
      float bRing = smoothstep(0.22, 0.265, t) * (1.0 - smoothstep(0.545, 0.575, t)) * (0.86 + 0.14 * sin(t * 210.0));
      float aRing = smoothstep(0.615, 0.645, t) * (1.0 - smoothstep(0.905, 0.935, t)) * (0.64 + 0.12 * cos(t * 175.0));
      float fRing = exp(-pow((t - 0.968) / 0.009, 2.0)) * 0.52;
      float cassini = smoothstep(0.0, 0.015, abs(t - uGap1) - 0.026);
      float encke = smoothstep(0.0, 0.008, abs(t - uGap2) - 0.009);
      float fineRinglets = 0.82 + 0.18 * sin(t * 145.0) * cos(t * 53.0);

      radialDensity = (cRing + bRing + aRing + fRing) * cassini * encke * fineRinglets;
      vec3 warmB = uRingColor * vec3(1.06, 1.01, 0.92);
      vec3 duskyC = uRingColor * vec3(0.72, 0.75, 0.82);
      vec3 coolA = uRingColor * vec3(0.94, 0.96, 1.0);
      radialTint = mix(duskyC, warmB, smoothstep(0.18, 0.30, t));
      radialTint = mix(radialTint, coolA, smoothstep(0.58, 0.68, t));
    } else if (uRingStyle < 1.5) {
      // Uranus: Dark dusty/icy charcoal ringlets (6, 5, 4, alpha, beta, eta, gamma, delta) + brighter outer epsilon ring
      float innerRinglets = 0.0;
      innerRinglets += exp(-pow((t - 0.14) / 0.014, 2.0)) * 0.42;
      innerRinglets += exp(-pow((t - 0.27) / 0.014, 2.0)) * 0.45;
      innerRinglets += exp(-pow((t - 0.41) / 0.015, 2.0)) * 0.52;
      innerRinglets += exp(-pow((t - 0.56) / 0.015, 2.0)) * 0.58;
      innerRinglets += exp(-pow((t - 0.70) / 0.016, 2.0)) * 0.55;
      float epsilonRing = exp(-pow((t - 0.90) / 0.022, 2.0)) * 0.95;
      radialDensity = clamp(innerRinglets + epsilonRing, 0.0, 1.0);
      radialTint = mix(uRingColor * 0.78, uRingColor * 1.15, smoothstep(0.78, 0.92, t));
    } else if (uRingStyle < 2.5) {
      // Jupiter: Gossamer halo + diffuse main dusty band
      float mainBand = exp(-pow((t - 0.62) / 0.14, 2.0)) * 0.75;
      float halo = smoothstep(0.0, 0.5, t) * (1.0 - smoothstep(0.65, 1.0, t)) * 0.32;
      radialDensity = (mainBand + halo) * (0.85 + 0.15 * sin(t * 48.0));
      radialTint = uRingColor * vec3(1.04, 0.88, 0.72);
    } else {
      // Neptune: Narrow Galle, Le Verrier, Lassell, Adams dusty rings with clumpy azimuthal arcs
      float galle = exp(-pow((t - 0.18) / 0.035, 2.0)) * 0.36;
      float leverrier = exp(-pow((t - 0.52) / 0.022, 2.0)) * 0.62;
      float adams = exp(-pow((t - 0.88) / 0.022, 2.0)) * (0.48 + 0.52 * smoothstep(0.2, 0.9, sin(az * 3.0 + 0.9)));
      radialDensity = clamp(galle + leverrier + adams, 0.0, 1.0);
    }

    // Soft penumbra & oblate-sphere planetary shadow across the nightside of the ring
    vec3 toStarVec = uStarPosWorld - uPlanetPosWorld;
    float starDist = max(1e-4, length(toStarVec));
    vec3 toStar = toStarVec / starDist;
    vec3 relPos = vPosWorld - uPlanetPosWorld;
    float proj = dot(relPos, toStar);
    float shadow = 1.0;
    if (proj < 0.0) {
      vec3 perpVec = relPos - toStar * proj;
      float yStretch = 1.0 / max(0.55, 1.0 - clamp(uPlanetOblateness, 0.0, 0.45));
      perpVec.y *= yStretch;
      float perpDist = length(perpVec);
      float penumbraW = max(uPlanetRadiusWorld * 0.04, (-proj) * (uStarRadiusWorld / starDist));
      shadow = smoothstep(uPlanetRadiusWorld * 0.985 - penumbraW, uPlanetRadiusWorld * 0.995 + penumbraW, perpDist);
    }

    // Forward/backscattering ice phase term
    vec3 viewDir = normalize(cameraPosition - vPosWorld);
    float phaseBoost = 0.86 + 0.22 * pow(0.5 + 0.5 * dot(toStar, viewDir), 2.0);

    vec3 col = radialTint * (0.06 + 0.94 * shadow) * phaseBoost * shimmer;
    float alpha = uOpacity * radialDensity;
    if (alpha < 0.015) discard;
    gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.94));
    #include <logdepthbuf_fragment>
  }
`;

export const STAR_VERT = `
  #include <common>
  #include <logdepthbuf_pars_vertex>
  varying vec2 vUv;
  varying vec3 vNormalWorld;
  varying vec3 vPosWorld;
  varying vec3 vLocalPos;

  void main() {
    vUv = uv;
    vLocalPos = position;
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vPosWorld = wp.xyz;
    vNormalWorld = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * wp;
    #include <logdepthbuf_vertex>
  }
`;

export const STAR_FRAG = `
  precision highp float;
  #include <common>
  #include <logdepthbuf_pars_fragment>
  varying vec2 vUv;
  varying vec3 vNormalWorld;
  varying vec3 vPosWorld;
  varying vec3 vLocalPos;

  uniform vec3 uStarColor;
  uniform float uStarTempK;
  uniform float uStarBrightness;
  uniform float uSurfaceDetail;
  uniform float uTime;
  uniform float uDysonDim;
  uniform float uSpectralMode;

  float hash(vec3 p) {
    p = fract(p * 0.3183099 + 0.1);
    p *= 17.0;
    return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
  }

  vec3 hash3v(vec3 p) {
    return vec3(
      hash(p + vec3(0.0, 0.0, 0.0)),
      hash(p + vec3(3.17, 1.41, 7.11)),
      hash(p + vec3(5.91, 8.23, 2.67))
    );
  }

  float noise(vec3 x) {
    vec3 i = floor(x);
    vec3 f = fract(x);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(mix(hash(i + vec3(0,0,0)), hash(i + vec3(1,0,0)), f.x),
          mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
      mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x),
          mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z
    );
  }

  // 3D Worley cellular convection: x = F1 center distance, y = F2 - F1 sharp intergranular lanes
  vec2 starWorley(vec3 p) {
    vec3 n = floor(p);
    vec3 f = fract(p);
    float f1 = 8.0;
    float f2 = 8.0;
    for (int k = -1; k <= 1; k++) {
      for (int j = -1; j <= 1; j++) {
        for (int i = -1; i <= 1; i++) {
          vec3 g = vec3(float(i), float(j), float(k));
          vec3 o = hash3v(n + g);
          vec3 r = g + (0.18 + 0.64 * o) - f;
          float d = dot(r, r);
          if (d < f1) {
            f2 = f1;
            f1 = d;
          } else if (d < f2) {
            f2 = d;
          }
        }
      }
    }
    return vec2(sqrt(f1), sqrt(f2) - sqrt(f1));
  }

  void main() {
    vec3 N = normalize(vNormalWorld);
    vec3 V = normalize(cameraPosition - vPosWorld);
    vec3 lp = normalize(vLocalPos);

    // Temperature-scaled photospheric convection (giant boiling plumes on cool M-stars vs fine crisp solar granules)
    float detailK = clamp(uSurfaceDetail, 0.0, 2.0);
    float tempNorm = clamp((uStarTempK - 2600.0) / 7000.0, 0.0, 1.0);
    float cellFreq = mix(7.5, 22.0, tempNorm);

    vec3 adv = lp * cellFreq + vec3(uTime * 0.18, -uTime * 0.09, uTime * 0.14);
    vec2 cell1 = starWorley(adv + noise(lp * 7.0 + uTime * 0.08) * 0.65);
    vec2 cell2 = starWorley(lp * (cellFreq * 2.15) - vec3(uTime * 0.25, uTime * 0.11, 0.0));
    float superGran = noise(lp * 4.2 + vec3(uTime * 0.06, 0.0, uTime * 0.05));

    // Crisp dark intergranular lanes separating bright convective plasma polygons
    float granLane = smoothstep(0.02, 0.24, cell1.y) * 0.72 + smoothstep(0.03, 0.28, cell2.y) * 0.28;
    float plasmaPeak = (1.0 - smoothstep(0.0, 0.78, cell1.x)) * granLane;

    // Active-latitude sunspots (umbra + filamentous penumbra + bright magnetic faculae)
    float latBelt = exp(-pow((abs(lp.y) - 0.30) / 0.19, 2.0));
    float spotField = noise(lp * 9.5 + vec3(uTime * 0.02, 0.0, -uTime * 0.015)) * 0.68
                    + noise(lp * 23.0 + vec3(2.1, uTime * 0.05, 0.7)) * 0.32;
    float spotDrive = spotField * (0.52 + 0.65 * latBelt);
    float spotSuppress = mix(1.0, 0.25, smoothstep(7500.0, 12000.0, uStarTempK));
    float penumbra = smoothstep(0.71, 0.79, spotDrive) * spotSuppress;
    float umbra = smoothstep(0.81, 0.89, spotDrive) * spotSuppress;
    float faculae = smoothstep(0.64, 0.74, spotDrive) * (1.0 - penumbra) * spotSuppress;

    float ndotv = max(dot(N, V), 0.0);
    // Eddington center-to-limb darkening + spectral reddening toward limb
    float limb = 0.32 + 0.68 * pow(ndotv, 0.46);

    vec3 base = uStarColor;
    if (uSpectralMode > 0.5 && uSpectralMode < 1.5) {
      base = vec3(1.0, 0.35, 0.12);
    } else if (uSpectralMode >= 1.5 && uSpectralMode < 2.5) {
      base = vec3(0.55, 0.65, 1.0);
    } else if (uSpectralMode >= 2.5 && uSpectralMode < 4.5) {
      base = vec3(0.75, 0.45, 1.0);
    }

    vec3 limbTint = mix(base * vec3(1.06, 0.42, 0.14), base, smoothstep(0.0, 0.55, ndotv));
    float cellShade = mix(0.62, 1.18, clamp(0.28 * superGran + 0.48 * plasmaPeak + 0.24 * granLane, 0.0, 1.0));
    cellShade = mix(0.95, cellShade, clamp(detailK, 0.0, 1.5));

    vec3 cellCol = limbTint * cellShade;
    cellCol += base * vec3(0.26, 0.22, 0.12) * faculae;
    cellCol = mix(cellCol, base * vec3(0.45, 0.22, 0.08), penumbra * 0.68);
    cellCol = mix(cellCol, base * vec3(0.08, 0.04, 0.02), umbra * 0.90);

    vec3 col = cellCol * limb * (0.90 * uStarBrightness) * uDysonDim;
    // Chromospheric inner limb rim glow
    col += base * vec3(1.05, 0.72, 0.38) * pow(1.0 - ndotv, 3.2) * 0.44 * uStarBrightness * uDysonDim;
    gl_FragColor = vec4(col, 1.0);
    #include <logdepthbuf_fragment>
  }
`;

export const STAR_CORONA_VERT = `
  #include <common>
  #include <logdepthbuf_pars_vertex>
  varying vec3 vNormalWorld;
  varying vec3 vPosWorld;
  varying vec3 vLocalPos;

  void main() {
    vLocalPos = position;
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vPosWorld = wp.xyz;
    vNormalWorld = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * wp;
    #include <logdepthbuf_vertex>
  }
`;

export const STAR_CORONA_FRAG = `
  precision highp float;
  #include <common>
  #include <logdepthbuf_pars_fragment>
  varying vec3 vNormalWorld;
  varying vec3 vPosWorld;
  varying vec3 vLocalPos;

  uniform vec3 uStarColor;
  uniform float uStarTempK;
  uniform float uStarBrightness;
  uniform float uTime;
  uniform float uDysonDim;

  float cHash(vec3 p) {
    p = fract(p * 0.3183099 + 0.13);
    p *= 17.0;
    return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
  }

  float cNoise(vec3 x) {
    vec3 i = floor(x);
    vec3 f = fract(x);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(mix(cHash(i + vec3(0,0,0)), cHash(i + vec3(1,0,0)), f.x),
          mix(cHash(i + vec3(0,1,0)), cHash(i + vec3(1,1,0)), f.x), f.y),
      mix(mix(cHash(i + vec3(0,0,1)), cHash(i + vec3(1,0,1)), f.x),
          mix(cHash(i + vec3(0,1,1)), cHash(i + vec3(1,1,1)), f.x), f.y), f.z
    );
  }

  void main() {
    vec3 N = normalize(vNormalWorld);
    vec3 V = normalize(cameraPosition - vPosWorld);
    vec3 lp = normalize(vLocalPos);
    // BackSide corona shell: bright near stellar edge, fading gracefully outward
    float ndotv = abs(dot(N, V));
    float edgeMask = pow(clamp(1.0 - ndotv, 0.0, 1.0), 1.9);
    float arc1 = cNoise(lp * 7.5 + vec3(uTime * 0.35, -uTime * 0.22, uTime * 0.28));
    float arc2 = cNoise(lp * 19.0 - vec3(uTime * 0.55, uTime * 0.4, 0.0));
    float prominence = smoothstep(0.42, 0.85, arc1 * 0.65 + arc2 * 0.35);
    vec3 chromCol = uStarTempK > 7500.0
      ? mix(uStarColor, vec3(0.55, 0.82, 1.0), 0.45)
      : mix(uStarColor * vec3(1.08, 0.42, 0.14), vec3(1.0, 0.72, 0.25), prominence);
    float alpha = edgeMask * (0.28 + 0.72 * prominence) * clamp(uStarBrightness * 0.68 * uDysonDim, 0.0, 1.15);
    gl_FragColor = vec4(chromCol * (0.75 + 0.65 * prominence), clamp(alpha, 0.0, 0.92));
    #include <logdepthbuf_fragment>
  }
`;

export const SKY_DOME_VERT = `
  varying vec3 vDir;
  void main() {
    vDir = normalize(position);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

export const SKY_DOME_FRAG = `
  precision highp float;
  varying vec3 vDir;
  uniform float uBrightness;

  float hash3(vec3 p) {
    p = fract(p * 0.3183099 + 0.13);
    p *= 17.0;
    return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
  }

  float noise3(vec3 x) {
    vec3 i = floor(x);
    vec3 f = fract(x);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(mix(hash3(i + vec3(0,0,0)), hash3(i + vec3(1,0,0)), f.x),
          mix(hash3(i + vec3(0,1,0)), hash3(i + vec3(1,1,0)), f.x), f.y),
      mix(mix(hash3(i + vec3(0,0,1)), hash3(i + vec3(1,0,1)), f.x),
          mix(hash3(i + vec3(0,1,1)), hash3(i + vec3(1,1,1)), f.x), f.y), f.z
    );
  }

  float fbm(vec3 p) {
    float s = 0.0;
    float a = 0.5;
    for (int i = 0; i < 4; i++) {
      s += a * noise3(p);
      p *= 2.07;
      a *= 0.5;
    }
    return s;
  }

  void main() {
    vec3 d = normalize(vDir);
    // Tilt galactic plane ~28 deg like real night-sky Milky Way
    float c = cos(0.48);
    float s = sin(0.48);
    vec3 gd = vec3(d.x, d.y * c + d.z * s, -d.y * s + d.z * c);

    float mwBand = exp(-pow(gd.y / 0.22, 2.0));
    float bulge = exp(-pow(length(gd - vec3(0.75, 0.0, 0.65)) / 0.52, 2.0));
    float neb = fbm(gd * 3.4 + vec3(1.2, 0.5, 2.1));
    float dust = fbm(gd * 8.5 + vec3(4.1, 1.3, 0.7));
    float rift = smoothstep(0.42, 0.76, dust) * mwBand;

    vec3 deepSpace = vec3(0.008, 0.011, 0.026);
    vec3 mwGlow = mix(vec3(0.06, 0.09, 0.22), vec3(0.18, 0.14, 0.26), neb) * mwBand * (0.65 + 0.7 * neb);
    vec3 bulgeGlow = vec3(0.24, 0.18, 0.12) * bulge * 0.65;
    vec3 faintNeb = vec3(0.08, 0.04, 0.14) * smoothstep(0.55, 0.85, fbm(d * 2.2));

    vec3 col = deepSpace + (mwGlow + bulgeGlow + faintNeb) * (1.0 - rift * 0.55) * clamp(uBrightness, 0.15, 2.2);
    gl_FragColor = vec4(col, 1.0);
  }
`;

export const STARFIELD_VERT = `
  #include <common>
  attribute float aSize;
  attribute float aPhase;
  varying vec3 vColor;
  varying float vPhase;
  uniform float uBrightness;
  uniform float uTime;

  void main() {
    float twinkle = 0.88 + 0.12 * sin(uTime * 1.4 + aPhase * 6.28318);
    vColor = color * uBrightness * twinkle;
    vPhase = aPhase;
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    gl_PointSize = aSize;
    gl_Position = projectionMatrix * mvPos;
  }
`;

export const STARFIELD_FRAG = `
  precision highp float;
  varying vec3 vColor;
  varying float vPhase;

  void main() {
    vec2 c = gl_PointCoord - vec2(0.5);
    float d = length(c);
    if (d > 0.5) discard;
    float core = exp(-d * d * 36.0);
    float halo = exp(-d * d * 8.5) * 0.45;
    float alpha = clamp(core + halo, 0.0, 1.0);
    vec3 col = mix(vColor, vec3(1.0), core * 0.45);
    gl_FragColor = vec4(col * (0.9 + core * 0.6) * (0.95 + 0.05 * vPhase), alpha);
  }
`;

export const DEBRIS_VERT = `
  #include <common>
  #include <logdepthbuf_pars_vertex>
  attribute float aSize;
  attribute float aKind;
  varying vec3 vColor;
  varying float vKind;
  uniform float uPointSize;

  void main() {
    vColor = color;
    vKind = aKind;
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    float rawSz = (uPointSize * max(0.3, aSize)) / max(0.05, -mvPos.z);
    float minSz = (aKind > 0.5 && aKind < 1.5) ? 9.0 : 2.2;
    float maxSz = (aKind > 0.5 && aKind < 1.5) ? 88.0 : 26.0;
    gl_PointSize = clamp(rawSz, minSz, maxSz);
    gl_Position = projectionMatrix * mvPos;
    #include <logdepthbuf_vertex>
  }
`;

export const DEBRIS_FRAG = `
  precision highp float;
  #include <common>
  #include <logdepthbuf_pars_fragment>
  varying vec3 vColor;
  varying float vKind;

  void main() {
    vec2 c = gl_PointCoord - vec2(0.5);
    float d = length(c);
    if (d > 0.5) discard;

    if (vKind > 0.5 && vKind < 1.5) {
      // Soft volumetric spiral/starburst nebula & dust cloud puff (prevents additive white blowout!)
      float cloud = exp(-d * d * 7.5) * pow(1.0 - d * 2.0, 1.4);
      gl_FragColor = vec4(vColor * 0.92, clamp(cloud * 0.24, 0.0, 0.28));
    } else if (vKind >= 1.5) {
      // Bright young O/B or starburst knot with subtle 4-point diffraction cross-sparkle
      float core = exp(-d * d * 22.0);
      float spikeX = exp(-abs(c.y) * 28.0) * exp(-abs(c.x) * 6.5);
      float spikeY = exp(-abs(c.x) * 28.0) * exp(-abs(c.y) * 6.5);
      float glow = clamp(core + (spikeX + spikeY) * 0.45, 0.0, 1.25);
      vec3 col = mix(vColor, vec3(1.0), core * 0.55);
      gl_FragColor = vec4(col * (1.2 + core * 0.6), clamp(glow, 0.0, 0.95));
    } else {
      // Crisp glowing star / rock / ejecta particle
      float core = exp(-d * d * 18.0);
      float aura = exp(-d * d * 6.5) * 0.42;
      float alpha = clamp(core + aura, 0.0, 1.0);
      vec3 col = mix(vColor, vec3(1.0), core * 0.32);
      gl_FragColor = vec4(col * (1.1 + core * 0.45), alpha);
    }
    #include <logdepthbuf_fragment>
  }
`;

export const CORONA_FRAG = `
  precision highp float;
  varying vec2 vUv;
  uniform vec3 uColor;
  uniform float uOpacity;
  void main() {
    vec2 p = vUv * 2.0 - 1.0;
    float d = length(p);
    if (d > 1.0) discard;
    float glow = pow(1.0 - d, 2.6);
    gl_FragColor = vec4(uColor * (1.0 + glow * 0.6), glow * uOpacity);
  }
`;

export const ACCRETION_DISK_FRAG = `
  precision highp float;
  #include <common>
  #include <logdepthbuf_pars_fragment>
  varying vec2 vUv;
  uniform float uTime;
  uniform vec3 uInnerColor;
  uniform vec3 uOuterColor;
  uniform float uIntensity;

  void main() {
    vec2 p = vUv * 2.0 - 1.0;
    float r = length(p);
    if (r < 0.22 || r > 1.0) discard;

    float angle = atan(p.y, p.x);
    float keplerShear = angle * 5.0 + 34.0 / max(0.28, r) - uTime * 3.6;
    float spiral = sin(keplerShear) * 0.35 + sin(keplerShear * 2.1 - r * 18.0) * 0.2 + 0.55;
    float bands = sin(r * 54.0 - uTime * 1.8) * 0.28 + 0.72;

    // Relativistic Doppler beaming: approaching left side blueshifts & brightens, receding side redshifts
    float beamAngle = cos(angle + 0.35);
    float doppler = pow(clamp(0.75 + 0.52 * beamAngle, 0.2, 1.65), 1.6);
    vec3 warmSide = mix(uOuterColor, vec3(1.0, 0.42, 0.14), clamp(-beamAngle, 0.0, 1.0) * 0.65);
    vec3 hotSide = mix(uInnerColor, vec3(0.86, 0.96, 1.0), clamp(beamAngle, 0.0, 1.0) * 0.7);
    vec3 col = mix(hotSide, warmSide, smoothstep(0.24, 0.92, r));

    float innerSurge = exp(-pow((r - 0.25) / 0.04, 2.0)) * 0.75;
    float edgeFade = smoothstep(0.22, 0.30, r) * (1.0 - smoothstep(0.68, 1.0, r));
    float alpha = (edgeFade * spiral * bands * doppler + innerSurge) * uIntensity;
    gl_FragColor = vec4(col * (1.1 + doppler * 0.55 + innerSurge), clamp(alpha, 0.0, 0.96));
    #include <logdepthbuf_fragment>
  }
`;

export const LENSED_HALO_FRAG = `
  precision highp float;
  #include <common>
  #include <logdepthbuf_pars_fragment>
  varying vec2 vUv;
  uniform float uTime;
  uniform vec3 uColor;
  void main() {
    vec2 p = vUv * 2.0 - 1.0;
    float r = length(p);
    if (r < 0.30 || r > 0.76) discard;
    float angle = atan(p.y, p.x);
    float photonRing = exp(-pow((r - 0.355) / 0.028, 2.0)) * 1.15;
    float warpedArch = exp(-pow((r - 0.47) / 0.085, 2.0)) * 0.42;
    float doppler = 0.8 + 0.32 * cos(angle + 0.35);
    float shimmer = 0.86 + 0.14 * sin(angle * 4.0 - uTime * 2.6);
    float tot = (photonRing + warpedArch) * doppler * shimmer;
    vec3 col = mix(uColor, vec3(1.0, 0.96, 0.88), clamp(photonRing * 0.65, 0.0, 1.0));
    gl_FragColor = vec4(col * (1.25 + tot * 0.5), clamp(tot, 0.0, 0.94));
    #include <logdepthbuf_fragment>
  }
`;

export const WORMHOLE_FRAG = `
  precision highp float;
  #include <common>
  #include <logdepthbuf_pars_fragment>
  varying vec2 vUv;
  varying vec3 vNormalWorld;
  varying vec3 vPosWorld;
  uniform float uTime;
  uniform vec3 uColorA;
  uniform vec3 uColorB;

  void main() {
    vec3 N = normalize(vNormalWorld);
    vec3 V = normalize(cameraPosition - vPosWorld);
    float ndotv = max(dot(N, V), 0.0);
    float rim = pow(1.0 - ndotv, 2.0);
    float swirl = 0.5 + 0.5 * sin(vUv.x * 38.0 + vUv.y * 18.0 - uTime * 4.5);
    vec3 throat = mix(vec3(0.02, 0.03, 0.12), uColorB, swirl * 0.45);
    vec3 col = mix(throat, uColorA * 1.6, rim);
    gl_FragColor = vec4(col, 0.94);
    #include <logdepthbuf_fragment>
  }
`;

export const GW_RIPPLE_FRAG = `
  precision highp float;
  #include <common>
  #include <logdepthbuf_pars_fragment>
  varying vec2 vUv;
  uniform float uTime;
  uniform float uStrain;
  uniform vec3 uColor;

  void main() {
    vec2 p = vUv * 2.0 - 1.0;
    float r = length(p);
    if (r < 0.06 || r > 1.0) discard;
    float ang = atan(p.y, p.x);
    float wave = sin(r * 28.0 - uTime * 5.2 + 2.0 * ang);
    float env = (1.0 - smoothstep(0.15, 1.0, r)) * smoothstep(0.06, 0.15, r);
    float alpha = max(0.0, wave) * env * clamp(uStrain, 0.15, 0.9);
    gl_FragColor = vec4(uColor, alpha * 0.55);
    #include <logdepthbuf_fragment>
  }
`;

export const SHOCKWAVE_SHELL_VERT = `
  #include <common>
  #include <logdepthbuf_pars_vertex>
  varying vec3 vNormalWorld;
  varying vec3 vPosWorld;
  varying vec3 vLocalPos;

  void main() {
    vLocalPos = position;
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vPosWorld = wp.xyz;
    vNormalWorld = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * wp;
    #include <logdepthbuf_vertex>
  }
`;

export const SHOCKWAVE_SHELL_FRAG = `
  precision highp float;
  #include <common>
  #include <logdepthbuf_pars_fragment>
  varying vec3 vNormalWorld;
  varying vec3 vPosWorld;
  varying vec3 vLocalPos;

  uniform vec3 uColorPrimary;
  uniform vec3 uColorSecondary;
  uniform float uProgress; // 0..1
  uniform float uTime;

  float hash3(vec3 p) {
    p = fract(p * 0.3183099 + 0.1);
    p *= 17.0;
    return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
  }

  float noise3(vec3 x) {
    vec3 i = floor(x);
    vec3 f = fract(x);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(mix(hash3(i + vec3(0,0,0)), hash3(i + vec3(1,0,0)), f.x),
          mix(hash3(i + vec3(0,1,0)), hash3(i + vec3(1,1,0)), f.x), f.y),
      mix(mix(hash3(i + vec3(0,0,1)), hash3(i + vec3(1,0,1)), f.x),
          mix(hash3(i + vec3(0,1,1)), hash3(i + vec3(1,1,1)), f.x), f.y), f.z
    );
  }

  void main() {
    vec3 N = normalize(vNormalWorld);
    vec3 V = normalize(cameraPosition - vPosWorld);
    float fresnel = pow(clamp(1.0 - abs(dot(N, V)), 0.0, 1.0), 1.65);

    float fil = 0.55 * noise3(vLocalPos * 4.2 + vec3(uTime * 0.25))
              + 0.45 * noise3(vLocalPos * 10.5 - vec3(uTime * 0.4));
    float filamentMask = 0.42 + 0.85 * smoothstep(0.28, 0.78, fil);

    float flash = exp(-pow(uProgress / 0.11, 2.0));
    float fade = (1.0 - smoothstep(0.22, 1.0, uProgress)) * (0.35 + 0.65 * fresnel);

    vec3 baseCol = mix(uColorPrimary, uColorSecondary, smoothstep(0.2, 0.85, fil));
    vec3 finalCol = mix(baseCol, vec3(1.0, 0.98, 0.92), flash * 0.85);
    float alpha = clamp((fade * filamentMask + flash * 0.55) * 0.9, 0.0, 0.95);
    if (alpha < 0.01) discard;
    gl_FragColor = vec4(finalCol * (1.25 + flash * 1.4), alpha);
    #include <logdepthbuf_fragment>
  }
`;

export const GRB_JET_VERT = `
  #include <common>
  #include <logdepthbuf_pars_vertex>
  varying vec2 vUv;
  varying vec3 vNormalWorld;
  varying vec3 vPosWorld;

  void main() {
    vUv = uv;
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vPosWorld = wp.xyz;
    vNormalWorld = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * wp;
    #include <logdepthbuf_vertex>
  }
`;

export const GRB_JET_FRAG = `
  precision highp float;
  #include <common>
  #include <logdepthbuf_pars_fragment>
  varying vec2 vUv;
  varying vec3 vNormalWorld;
  varying vec3 vPosWorld;

  uniform vec3 uColor;
  uniform float uProgress;
  uniform float uTime;

  void main() {
    vec3 N = normalize(vNormalWorld);
    vec3 V = normalize(cameraPosition - vPosWorld);
    float core = pow(abs(dot(N, V)), 0.75);
    float pulse = 0.72 + 0.28 * sin(vUv.y * 28.0 - uTime * 14.0);
    float tipFade = smoothstep(0.0, 0.12, vUv.y) * (1.0 - smoothstep(0.55, 1.0, vUv.y));
    float alpha = core * pulse * tipFade * (1.0 - smoothstep(0.25, 1.0, uProgress)) * 0.85;
    if (alpha < 0.01) discard;
    gl_FragColor = vec4(mix(uColor, vec3(1.0), core * 0.65) * 1.45, alpha);
    #include <logdepthbuf_fragment>
  }
`;
