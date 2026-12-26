// Cinema-grade GLSL shaders for Universe Sandbox WebGL2 Renderer
// All world-space shaders support Three.js logarithmicDepthBuffer and WebGL2 strict compile rules.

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
  uniform float uStarFluxes[4];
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
  // Indirect planetshine / earthshine bounce lighting on moons
  uniform vec3 uBouncePos;
  uniform vec3 uBounceColor;
  uniform float uBounceIntensity;
  // Adaptive LOD quality: 0.5 lite, 1.0 balanced, 1.5 high
  uniform float uQuality;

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

  // Oren-Nayar rough reflectance for dusty/rocky regolith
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

  // GGX microfacet specular term for crisp ocean sun-glint
  float ggxSpec(vec3 N, vec3 L, vec3 V, float alphaRough) {
    vec3 H = normalize(L + V);
    float ndoth = max(dot(N, H), 0.0);
    float ndotl = max(dot(N, L), 0.0);
    float ndotv = max(dot(N, V), 0.0);
    float a2 = alphaRough * alphaRough;
    float denom = ndoth * ndoth * (a2 - 1.0) + 1.0;
    float D = a2 / max(1e-5, 3.14159265 * denom * denom);
    float k = (alphaRough + 1.0);
    k = (k * k) * 0.125;
    float G = (ndotl / max(1e-4, ndotl * (1.0 - k) + k)) * (ndotv / max(1e-4, ndotv * (1.0 - k) + k));
    float F = 0.02 + 0.98 * pow(1.0 - max(dot(H, V), 0.0), 5.0);
    return (D * G * F) / max(0.08, 4.0 * ndotl * ndotv);
  }

  // Analytical ray-sphere penumbra/umbra eclipse attenuation + coppery lunar eclipse tint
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
      vec3 umbraTint = mix(vec3(0.20, 0.045, 0.02), vec3(1.0), shadow);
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
      float cRing = smoothstep(0.0, 0.24, t) * 0.30;
      float bRing = smoothstep(0.21, 0.27, t) * (1.0 - smoothstep(0.545, 0.575, t)) * 0.96;
      float cassini = smoothstep(0.0, 0.018, abs(t - uRingParams.z) - 0.025);
      float aRing = smoothstep(0.60, 0.64, t) * (1.0 - smoothstep(0.91, 0.96, t)) * 0.68;
      float fine = 0.70 + 0.30 * sin(t * 165.0);
      band = max(cRing, max(bRing, aRing)) * cassini * fine;
    } else if (uRingStyle < 1.5) {
      band = 0.35 * pow(max(0.0, sin(t * 58.0)), 6.0);
    } else {
      band = 0.16 * sin(t * 3.14159265);
    }
    return 1.0 - clamp(band * uRingParams.w * 0.86, 0.0, 0.88);
  }

  void main() {
    vec3 geomN = normalize(vNormalWorld);
    vec3 V = normalize(cameraPosition - vPosWorld);
    vec3 texCol = uUseHero > 0.5 ? texture2D(uHeroMap, vUv).rgb : texture2D(uSurfaceMap, vUv).rgb;
    vec4 dataSample = uUseHero > 0.5 ? texture2D(uHeroDataMap, vUv) : texture2D(uDataMap, vUv);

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
    bool highQ = uQuality > 0.72;

    if (highQ && uIsGasGiant > 0.5 && uUseHero > 0.5 && uSurfaceDetail > 0.02) {
      float zonal = pFbm(vec3(lp.x * 7.8 + sin(lp.y * 14.5) * 0.55 + uTime * 0.032, lp.y * 26.0, lp.z * 7.8 + uTime * 0.02));
      float microSwirl = pFbm(vec3(lp.x * 24.0 + zonal * 1.45, lp.y * 54.0, lp.z * 24.0 - uTime * 0.042));
      texCol *= 0.90 + (0.095 * zonal + 0.115 * microSwirl) * clamp(uSurfaceDetail, 0.0, 1.8);
    } else if (highQ && uIsGasGiant < 0.5 && uSurfaceDetail > 0.02) {
      float fineGrit = pFbm(lp * 46.0) * 0.62 + pNoise(lp * 115.0) * 0.38;
      float regolithMod = (fineGrit - 0.5) * 0.16 * clamp(uSurfaceDetail, 0.0, 1.8) * (1.0 - oceanMask * 0.85);
      texCol = clamp(texCol * (1.0 + regolithMod), 0.0, 1.0);
    }

    // Finite-difference elevation bump normal perturbation + GPU micro-relief
    vec2 du = uUseHero > 0.5 ? vec2(1.0 / 1024.0, 0.0) : vec2(1.0 / 192.0, 0.0);
    vec2 dv = uUseHero > 0.5 ? vec2(0.0, 1.0 / 512.0) : vec2(0.0, 1.0 / 96.0);
    float hL = uUseHero > 0.5 ? texture2D(uHeroDataMap, vUv - du).r : texture2D(uDataMap, vUv - du).r;
    float hR = uUseHero > 0.5 ? texture2D(uHeroDataMap, vUv + du).r : texture2D(uDataMap, vUv + du).r;
    float hD = uUseHero > 0.5 ? texture2D(uHeroDataMap, vUv - dv).r : texture2D(uDataMap, vUv - dv).r;
    float hU = uUseHero > 0.5 ? texture2D(uHeroDataMap, vUv + dv).r : texture2D(uDataMap, vUv + dv).r;
    float bumpAmp = uBumpStrength * (1.0 - oceanMask * 0.90);
    float microDx = 0.0;
    float microDz = 0.0;
    float microAmp = 0.0;
    if (highQ && uSurfaceDetail > 0.02) {
      if (uIsGasGiant < 0.5 && oceanMask <= 0.45) {
        float microC = pFbm(lp * 54.0);
        microDx = (pFbm(lp * 54.0 + vec3(0.06, 0.0, 0.0)) - microC) * 0.55;
        microDz = (pFbm(lp * 54.0 + vec3(0.0, 0.0, 0.06)) - microC) * 0.55;
        microAmp = clamp(uSurfaceDetail, 0.0, 2.0) * 1.45;
      } else if (oceanMask > 0.45) {
        // Dual-frequency animated ocean capillary waves
        float w1 = pNoise(lp * 76.0 + vec3(uTime * 0.28, 0.0, uTime * 0.19));
        float w2 = pNoise(lp * 145.0 - vec3(uTime * 0.18, uTime * 0.12, -uTime * 0.25));
        float wC = w1 * 0.65 + w2 * 0.35;
        float wX = pNoise(lp * 76.0 + vec3(0.08 + uTime * 0.28, 0.0, uTime * 0.19)) * 0.65
                 + pNoise(lp * 145.0 - vec3(uTime * 0.18 - 0.05, uTime * 0.12, -uTime * 0.25)) * 0.35;
        float wZ = pNoise(lp * 76.0 + vec3(uTime * 0.28, 0.0, 0.08 + uTime * 0.19)) * 0.65
                 + pNoise(lp * 145.0 - vec3(uTime * 0.18, uTime * 0.12, 0.05 - uTime * 0.25)) * 0.35;
        microDx = (wX - wC) * 0.55;
        microDz = (wZ - wC) * 0.55;
        microAmp = 0.36 * clamp(uSurfaceDetail, 0.0, 1.5);
      }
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

    vec3 totalLight = vec3(0.005, 0.008, 0.015) + vec3(0.86, 0.91, 1.0) * uAmbientLight;
    float maxNight = 1.0;

    if (uStarCount == 0) {
      totalLight = vec3(0.92);
      maxNight = 0.0;
    } else {
      float cloudShad = (highQ && uCloudCoverage > 0.08 && uIsGasGiant < 0.5 && uSpectralMode < 0.5)
        ? 1.0 - cloudShadowNoise(lp) * uCloudCoverage * 0.36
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

        float twilight = smoothstep(-0.17, 0.14, ndotl) * (1.0 - smoothstep(0.04, 0.34, ndotl)) * clamp(uAtmDensity, 0.0, 1.0);
        vec3 twilightTint = vec3(1.0, 0.46, 0.18) * twilight * 0.34;
        float fluxW = uStarFluxes[i] > 0.0 ? uStarFluxes[i] : 1.0;
        totalLight += (uStarColors[i] * diffuse * 1.22 + twilightTint) * directAttn * fluxW;
        maxNight = min(maxNight, 1.0 - smoothstep(-0.08, 0.22, ndotl) * clamp(fluxW * 1.4, 0.0, 1.0));

        // GGX Microfacet Ocean Sun-Glint + Fresnel sky reflection
        if (oceanMask > 0.45 && uSpectralMode < 0.5 && ndotl > 0.0) {
          float glint = ggxSpec(N, L, V, 0.16) * 0.88;
          float fresOcean = pow(1.0 - max(dot(N, V), 0.0), 4.5) * 0.24;
          totalLight += uStarColors[i] * (glint + fresOcean) * ndotl * directAttn * fluxW;
        }
      }
    }

    // Indirect Planetshine / Earthshine bounce lighting onto moons!
    if (uBounceIntensity > 0.005) {
      vec3 Lb = normalize(uBouncePos - vPosWorld);
      float ndb = max(dot(N, Lb), 0.0);
      totalLight += uBounceColor * ndb * uBounceIntensity;
    }

    vec3 col = texCol * totalLight;

    // Night-side metropolitan city lights + subtle storm lightning flashes
    if (uShowCityLights > 0.5 && uCityIntensity > 0.02 && uSpectralMode < 0.5) {
      float cityVal = dataSample.g;
      if (cityVal > 0.03) {
        float cityWeb = smoothstep(0.22, 0.80, pNoise(lp * 185.0)) * 0.72 + 0.45;
        vec3 cityTint = mix(vec3(1.0, 0.62, 0.20), vec3(1.0, 0.92, 0.68), cityVal);
        col += cityTint * maxNight * cityVal * cityWeb * 1.62;
      }
    }
    if (highQ && uCloudCoverage > 0.25 && maxNight > 0.62 && uIsGasGiant < 0.5 && uSpectralMode < 0.5) {
      float latStorm = exp(-pow((abs(lp.y) - 0.16) / 0.22, 2.0));
      float cell = pNoise(lp * 28.0 + vec3(floor(uTime * 2.2) * 3.17, 1.4, floor(uTime * 1.5) * 2.31));
      float bolt = pow(smoothstep(0.84, 0.985, cell), 3.0) * latStorm * maxNight * smoothstep(0.25, 0.7, uCloudCoverage);
      col += vec3(0.68, 0.84, 1.0) * bolt * 1.35;
    }

    // Localized incandescent magma impact crater + seismic P/S wavefronts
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

    // Multi-altitude Polar Auroral Ovals (green oxygen / magenta-violet nitrogen curtains)
    if (uShowAuroras > 0.5 && uHasDynamo > 0.5 && uAtmDensity > 0.12 && uSpectralMode < 0.5) {
      float absLat = abs(localDir.y);
      float oval = exp(-pow((absLat - 0.915) / 0.042, 2.0));
      if (oval > 0.015) {
        float az = atan(localDir.z, localDir.x);
        float curtain = 0.5 + 0.5 * sin(az * 9.0 + uTime * 0.95 + pFbm(lp * 9.0 + uTime * 0.14) * 5.6);
        float ribbon = 0.5 + 0.5 * sin(az * 19.0 - uTime * 1.35 + absLat * 32.0);
        float shimmer = pFbm(lp * 16.0 + vec3(uTime * 0.25, uTime * 0.14, -uTime * 0.2));
        float auroraMask = oval * pow(curtain, 1.3) * (0.55 + 0.45 * ribbon) * (0.35 + 1.05 * shimmer) * (0.42 + 0.85 * maxNight);
        vec3 auroraBase = uIsGasGiant > 0.5 ? vec3(0.18, 0.82, 1.0) : vec3(0.12, 0.98, 0.54);
        vec3 auroraMid = vec3(0.32, 0.88, 0.92);
        vec3 auroraUpper = vec3(0.76, 0.24, 0.98);
        vec3 auroraCol = mix(auroraBase, mix(auroraMid, auroraUpper, smoothstep(0.48, 0.88, shimmer)), smoothstep(0.28, 0.78, ribbon));
        col += auroraCol * auroraMask * 0.98;
      }
    }

    // Rayleigh / Mie aerial perspective + Fresnel atmospheric limb scattering + ISS night-side airglow
    float ndotv = max(dot(geomN, V), 0.0);
    float fresnel = pow(1.0 - ndotv, 3.6);
    float aerialHaze = pow(1.0 - ndotv, 2.5) * clamp(uAtmDensity, 0.0, 1.0) * (1.0 - maxNight * 0.86);
    vec3 atmTint = uSpectralMode > 1.5 && uSpectralMode < 2.5 ? vec3(0.45, 0.55, 1.0) : uAtmColor;
    if (uSpectralMode < 0.5 && uIsGasGiant < 0.5) {
      col = mix(col, atmTint * 0.86, clamp(aerialHaze * 0.40, 0.0, 0.44));
    }
    col += atmTint * fresnel * clamp(uAtmDensity, 0.0, 1.2) * (0.28 + 0.72 * (1.0 - maxNight * 0.78)) * 0.88;
    if (uSpectralMode < 0.5 && uIsGasGiant < 0.5 && uAtmDensity > 0.18) {
      float airglow = pow(1.0 - ndotv, 5.5) * maxNight * clamp(uAtmDensity, 0.0, 1.0);
      col += mix(vec3(0.14, 0.82, 0.68), atmTint, 0.45) * airglow * 0.34;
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

  // 6-step analytical Rayleigh + Henyey-Greenstein Mie limb scattering shell
  void main() {
    vec3 N = normalize(vNormalWorld);
    vec3 V = normalize(cameraPosition - vPosWorld);
    float absNV = abs(dot(N, V));
    float chord = pow(clamp(1.0 - absNV, 0.0, 1.0), 2.35);

    vec3 rayleighSum = vec3(0.0);
    vec3 mieSum = vec3(0.0);
    float maxDay = 0.05;

    if (uStarCount == 0) {
      rayleighSum = uAtmColor * 0.8;
      maxDay = 0.8;
    } else {
      for (int i = 0; i < 4; i++) {
        if (i >= uStarCount) break;
        vec3 L = normalize(uStarPositions[i] - vPosWorld);
        float nl = dot(-N, L);
        float mu = dot(-V, L); // +1 when looking directly toward star (crescent/backlit!)

        // Henyey-Greenstein Mie forward scattering peak (g = 0.72)
        float g = 0.72;
        float g2 = g * g;
        float miePhase = (1.0 - g2) / (4.0 * 3.14159265 * pow(max(0.06, 1.0 + g2 - 2.0 * g * mu), 1.5));

        // 6-sample optical depth gradient along terminator
        vec3 accum = vec3(0.0);
        for (int s = 0; s < 6; s++) {
          float f = (float(s) + 0.5) / 6.0;
          float nlS = nl + (f - 0.5) * 0.24;
          float lit = smoothstep(-0.32, 0.42, nlS);
          float sunsetBand = exp(-pow((nlS + 0.04) / 0.19, 2.0));
          vec3 tint = mix(uAtmColor, vec3(1.0, 0.44, 0.18), sunsetBand * 0.58);
          accum += tint * lit * (0.65 + 0.35 * (1.0 - f));
        }
        accum /= 6.0;

        float dayFac = smoothstep(-0.34, 0.48, nl);
        maxDay = max(maxDay, dayFac);
        rayleighSum += accum * uStarColors[i] * (0.95 + 0.45 * dayFac);
        mieSum += uStarColors[i] * mix(uAtmColor, vec3(1.0, 0.82, 0.58), 0.35) * miePhase * smoothstep(-0.25, 0.35, nl) * 0.32;
      }
    }

    vec3 outCol = (rayleighSum + mieSum) * uExposureBoost;
    float alpha = chord * max(0.10, maxDay) * clamp(uAtmDensity * 0.82, 0.05, 0.86);
    gl_FragColor = vec4(outCol, clamp(alpha, 0.0, 0.90));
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

  float sampleCloud(vec3 cp) {
    vec3 warp = vec3(
      fbmCloud(cp * 3.2 + vec3(uTime * 0.008, 0.0, uTime * 0.006)),
      fbmCloud(cp * 3.2 + vec3(2.4, uTime * 0.005, 1.3)),
      fbmCloud(cp * 3.2 + vec3(4.1, 1.7, -uTime * 0.007))
    );
    float dryBelt = exp(-pow((abs(cp.y) - 0.39) / 0.15, 2.0));
    return 0.50 * fbmCloud(cp * 4.8 + (warp - 0.5) * 1.9 + vec3(uTime * 0.01, 0.0, 0.0))
         + 0.34 * fbmCloud(cp * 10.5 + vec3(sin(cp.y * 5.0) * 0.45, 0.0, 0.0))
         + 0.16 * noise(cp * 24.0 + warp * 2.4)
         - dryBelt * 0.11;
  }

  void main() {
    vec3 N = normalize(vNormalWorld);
    vec3 cp = normalize(vLocalPos);
    float band = sampleCloud(cp);
    float cloudMask = smoothstep(0.50, 0.77, band) * uCloudOpacity;
    if (cloudMask < 0.024) discard;

    // Self-shadowing bump relief sampled offset toward primary star
    float selfShade = 1.0;
    vec3 light = vec3(0.01) + vec3(0.75, 0.85, 1.0) * uAmbientLight;
    if (uStarCount == 0) {
      light = vec3(1.05);
    } else {
      vec3 L0 = normalize(uStarPositions[0] - vPosWorld);
      float bandOff = sampleCloud(normalize(cp + L0 * 0.025));
      selfShade = clamp(0.84 + (band - bandOff) * 2.4, 0.62, 1.18);

      for (int i = 0; i < 4; i++) {
        if (i >= uStarCount) break;
        vec3 L = normalize(uStarPositions[i] - vPosWorld);
        float rawNdl = dot(N, L);
        float ndotl = smoothstep(-0.09, 0.25, rawNdl);
        float sunset = exp(-pow((rawNdl - 0.01) / 0.14, 2.0));
        vec3 tint = mix(vec3(1.12), vec3(1.0, 0.56, 0.30), sunset * 0.58);
        light += uStarColors[i] * tint * ndotl * (i == 0 ? selfShade : 1.0);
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
  uniform vec3 uPlanetAxis;
  uniform vec3 uPlanetPosWorld;
  uniform float uPlanetRadiusWorld;
  uniform vec3 uStarPosWorld;
  uniform float uStarRadiusWorld;

  float rHash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }

  void main() {
    float r = length(vLocalPos.xz);
    float t = (r - uInnerNorm) / max(0.001, uOuterNorm - uInnerNorm);
    if (t < 0.0 || t > 1.0) discard;

    float az = atan(vLocalPos.z, vLocalPos.x) - uTime * 0.38 / pow(max(1.0, r), 1.5);
    float shimmer = 0.92 + 0.08 * sin(az * 20.0 + t * 125.0);
    // Resonant spiral density wavelets across main icy bands
    float densityWave = 0.90 + 0.10 * sin(az * 2.0 + t * 220.0) * sin(t * 95.0);

    vec3 radialTint = uRingColor;
    float radialDensity = 0.0;

    if (uRingStyle < 0.5) {
      float cRing = smoothstep(0.02, 0.09, t) * (1.0 - smoothstep(0.22, 0.26, t)) * 0.30;
      float bRing = smoothstep(0.22, 0.265, t) * (1.0 - smoothstep(0.545, 0.575, t)) * (0.86 + 0.14 * sin(t * 240.0));
      float aRing = smoothstep(0.615, 0.645, t) * (1.0 - smoothstep(0.905, 0.935, t)) * (0.65 + 0.14 * cos(t * 195.0));
      float fRing = exp(-pow((t - 0.968) / 0.009, 2.0)) * 0.56;
      float cassini = smoothstep(0.0, 0.015, abs(t - uGap1) - 0.026);
      float encke = smoothstep(0.0, 0.008, abs(t - uGap2) - 0.009);
      float fineRinglets = (0.78 + 0.22 * sin(t * 185.0) * cos(t * 61.0)) * densityWave;

      radialDensity = (cRing + bRing + aRing + fRing) * cassini * encke * fineRinglets;
      vec3 warmB = uRingColor * vec3(1.07, 1.01, 0.91);
      vec3 duskyC = uRingColor * vec3(0.70, 0.75, 0.84);
      vec3 coolA = uRingColor * vec3(0.94, 0.97, 1.02);
      radialTint = mix(duskyC, warmB, smoothstep(0.18, 0.30, t));
      radialTint = mix(radialTint, coolA, smoothstep(0.58, 0.68, t));
    } else if (uRingStyle < 1.5) {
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
      float mainBand = exp(-pow((t - 0.62) / 0.14, 2.0)) * 0.75;
      float halo = smoothstep(0.0, 0.5, t) * (1.0 - smoothstep(0.65, 1.0, t)) * 0.32;
      radialDensity = (mainBand + halo) * (0.85 + 0.15 * sin(t * 48.0));
      radialTint = uRingColor * vec3(1.04, 0.88, 0.72);
    } else {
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
      float oblate = clamp(uPlanetOblateness, 0.0, 0.45);
      float invScale = 1.0 / max(0.55, 1.0 - oblate);
      // Project onto true tilted planetary spin axis (fixes ring shadow on Saturn 26.7 deg & Uranus 97.8 deg)
      vec3 axis = length(uPlanetAxis) > 0.1 ? normalize(uPlanetAxis) : vec3(0.0, 1.0, 0.0);
      float axialComp = dot(perpVec, axis);
      vec3 corrected = perpVec + axis * axialComp * (invScale - 1.0);
      float perpDist = length(corrected);
      float penumbraW = max(uPlanetRadiusWorld * 0.04, (-proj) * (uStarRadiusWorld / starDist));
      shadow = smoothstep(uPlanetRadiusWorld * 0.985 - penumbraW, uPlanetRadiusWorld * 0.995 + penumbraW, perpDist);
    }

    // Henyey-Greenstein forward/back-scattering ice crystal phase function + micro-glint
    vec3 viewDir = normalize(cameraPosition - vPosWorld);
    float mu = dot(toStar, -viewDir);
    float hg = (1.0 - 0.48 * 0.48) / pow(max(0.18, 1.0 + 0.48 * 0.48 - 0.96 * mu), 1.5);
    float phaseBoost = clamp(0.76 + 0.24 * hg, 0.72, 1.48);
    float iceSparkle = pow(rHash(vec2(floor(t * 280.0), floor((az + 3.14159) * 140.0))), 26.0) * 0.65;

    vec3 col = (radialTint * phaseBoost + vec3(1.0, 0.98, 0.92) * iceSparkle) * (0.06 + 0.94 * shadow) * shimmer;
    float alpha = uOpacity * radialDensity;
    if (alpha < 0.015) discard;
    gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.95));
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
    vec3 rawLp = normalize(vLocalPos);

    // Solar differential rotation: equator spins faster than poles
    float omega = (1.0 - 0.28 * rawLp.y * rawLp.y) * uTime * 0.085;
    float cs = cos(omega);
    float sn = sin(omega);
    vec3 lp = vec3(rawLp.x * cs - rawLp.z * sn, rawLp.y, rawLp.x * sn + rawLp.z * cs);

    float ndotv = max(dot(N, V), 0.0);
    float detailK = clamp(uSurfaceDetail, 0.0, 2.0);
    vec3 base = uStarColor;
    if (uSpectralMode > 0.5 && uSpectralMode < 1.5) base = vec3(1.0, 0.35, 0.12);
    else if (uSpectralMode >= 1.5 && uSpectralMode < 2.5) base = vec3(0.55, 0.65, 1.0);
    else if (uSpectralMode >= 2.5 && uSpectralMode < 4.5) base = vec3(0.75, 0.45, 1.0);

    // Brown dwarf banded cloud decks with deep glowing infrared magma crevices
    if (uStarTempK < 2500.0) {
      float band = sin(lp.y * 16.0 + noise(lp * 6.0 + vec3(uTime * 0.04, 0.0, 0.0)) * 3.2) * 0.5 + 0.5;
      float crack = smoothstep(0.56, 0.86, noise(lp * 11.0 - vec3(uTime * 0.06, 0.0, uTime * 0.03)));
      vec3 cloudCol = vec3(0.18, 0.06, 0.04);
      vec3 emberCol = vec3(1.0, 0.32, 0.06) * (0.9 + 0.4 * crack);
      vec3 bdCol = mix(cloudCol, emberCol, clamp(crack * 0.85 + band * 0.28, 0.0, 1.0));
      float limb = 0.36 + 0.64 * pow(ndotv, 0.5);
      gl_FragColor = vec4(bdCol * limb * (0.95 * uStarBrightness) * uDysonDim, 1.0);
      #include <logdepthbuf_fragment>
      return;
    }

    float tempNorm = clamp((uStarTempK - 2600.0) / 7000.0, 0.0, 1.0);
    float cellFreq = mix(7.5, 22.0, tempNorm);

    vec3 adv = lp * cellFreq + vec3(uTime * 0.16, -uTime * 0.08, uTime * 0.12);
    vec2 cell1 = starWorley(adv + noise(lp * 7.0 + uTime * 0.08) * 0.65);
    vec2 cell2 = starWorley(lp * (cellFreq * 2.15) - vec3(uTime * 0.22, uTime * 0.10, 0.0));
    float superGran = noise(lp * 4.2 + vec3(uTime * 0.06, 0.0, uTime * 0.05));

    float granLane = smoothstep(0.02, 0.24, cell1.y) * 0.72 + smoothstep(0.03, 0.28, cell2.y) * 0.28;
    float plasmaPeak = (1.0 - smoothstep(0.0, 0.78, cell1.x)) * granLane;

    // Active-latitude sunspots + pulsing magnetic flare plages
    float latBelt = exp(-pow((abs(rawLp.y) - 0.30) / 0.19, 2.0));
    float spotField = noise(lp * 9.5 + vec3(uTime * 0.02, 0.0, -uTime * 0.015)) * 0.68
                    + noise(lp * 23.0 + vec3(2.1, uTime * 0.05, 0.7)) * 0.32;
    float spotDrive = spotField * (0.52 + 0.65 * latBelt);
    float spotSuppress = mix(1.0, 0.25, smoothstep(7500.0, 12000.0, uStarTempK));
    float penumbra = smoothstep(0.71, 0.79, spotDrive) * spotSuppress;
    float umbra = smoothstep(0.81, 0.89, spotDrive) * spotSuppress;
    float plagePulse = 0.72 + 0.28 * sin(uTime * 2.6 + lp.x * 12.0 + lp.z * 9.0);
    float faculae = smoothstep(0.62, 0.74, spotDrive) * (1.0 - penumbra) * spotSuppress * plagePulse;

    float limb = 0.24 + 0.76 * pow(ndotv, 0.52);
    vec3 limbTint = mix(base * vec3(1.12, 0.34, 0.09), base, smoothstep(0.0, 0.60, ndotv));
    float cellShade = mix(0.46, 1.24, clamp(0.24 * superGran + 0.50 * plasmaPeak + 0.26 * granLane, 0.0, 1.0));
    cellShade = mix(0.95, cellShade, clamp(detailK, 0.0, 1.5));

    vec3 cellCol = limbTint * cellShade;
    cellCol += base * vec3(0.44, 0.32, 0.14) * faculae;
    cellCol = mix(cellCol, base * vec3(0.36, 0.16, 0.05), penumbra * 0.78);
    cellCol = mix(cellCol, base * vec3(0.04, 0.02, 0.01), umbra * 0.95);

    vec3 col = cellCol * limb * (0.86 * uStarBrightness) * uDysonDim;
    col += base * vec3(1.10, 0.68, 0.32) * pow(1.0 - ndotv, 3.2) * 0.42 * uStarBrightness * uDysonDim;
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
    float ndotv = abs(dot(N, V));
    float edgeMask = pow(clamp(1.0 - ndotv, 0.0, 1.0), 1.8);
    float arc1 = cNoise(lp * 7.5 + vec3(uTime * 0.38, -uTime * 0.22, uTime * 0.28));
    float arc2 = cNoise(lp * 19.0 - vec3(uTime * 0.58, uTime * 0.42, 0.0));
    float loops = pow(0.5 + 0.5 * sin(atan(lp.z, lp.x) * 8.0 + lp.y * 14.0 - uTime * 1.1), 4.0);
    float fineLoop = pow(0.5 + 0.5 * cos(atan(lp.z, lp.x) * 16.0 - lp.y * 22.0 + uTime * 1.6), 6.0);
    float prominence = smoothstep(0.36, 0.84, arc1 * 0.52 + arc2 * 0.26 + loops * 0.24 + fineLoop * 0.18);
    vec3 chromCol = uStarTempK > 7500.0
      ? mix(uStarColor, vec3(0.55, 0.84, 1.0), 0.48)
      : mix(uStarColor * vec3(1.10, 0.38, 0.12), vec3(1.0, 0.78, 0.30), prominence);
    float alpha = edgeMask * (0.28 + 0.78 * prominence) * clamp(uStarBrightness * 0.72 * uDysonDim, 0.0, 1.2);
    gl_FragColor = vec4(chromCol * (0.8 + 0.7 * prominence), clamp(alpha, 0.0, 0.94));
    #include <logdepthbuf_fragment>
  }
`;

export const STAR_HALO_FRAG = `
  precision highp float;
  #include <common>
  #include <logdepthbuf_pars_fragment>
  varying vec2 vUv;
  uniform vec3 uColor;
  uniform float uTime;
  uniform float uOpacity;

  void main() {
    vec2 p = vUv * 2.0 - 1.0;
    float d = length(p);
    if (d > 1.0) discard;
    float ang = atan(p.y, p.x);

    // CRITICAL: Mask out inner photosphere disc so boiling granulation & sunspots are NEVER washed out!
    float outerMask = smoothstep(0.18, 0.27, d);
    float limbRing = exp(-pow((d - 0.23) / 0.055, 2.0)) * 0.52;
    float halo = pow(max(0.0, 1.0 - d), 3.4) * 0.62 * outerMask;

    // Animated coronal helmet streamers & polar dipole plumes
    float streamerA = pow(0.5 + 0.5 * sin(ang * 5.0 + uTime * 0.24 + d * 2.2), 3.0);
    float streamerB = pow(0.5 + 0.5 * cos(ang * 9.0 - uTime * 0.36 - d * 3.0), 4.0);
    float streamers = (streamerA * 0.6 + streamerB * 0.4) * exp(-d * 3.1) * outerMask * 0.64;

    // Subtle Hubble/anamorphic optical flare streaks outside photosphere limb
    float hFlare = exp(-abs(p.y) * 32.0) * exp(-abs(p.x) * 3.4) * 0.22 * outerMask;
    float vFlare = exp(-abs(p.x) * 32.0) * exp(-abs(p.y) * 4.0) * 0.14 * outerMask;

    float intensity = (limbRing + halo + streamers + hFlare + vFlare) * uOpacity;
    vec3 col = mix(uColor, vec3(1.0, 0.96, 0.88), clamp(limbRing * 0.72, 0.0, 1.0));
    gl_FragColor = vec4(col * (1.02 + limbRing * 0.45), clamp(intensity, 0.0, 0.92));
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
    float c = cos(0.48);
    float s = sin(0.48);
    vec3 gd = vec3(d.x, d.y * c + d.z * s, -d.y * s + d.z * c);

    float mwBand = exp(-pow(gd.y / 0.21, 2.0));
    float bulge = exp(-pow(length(gd - vec3(0.75, 0.0, 0.65)) / 0.50, 2.0));
    float neb = fbm(gd * 3.6 + vec3(1.2, 0.5, 2.1));
    float dust = fbm(gd * 9.2 + vec3(4.1, 1.3, 0.7));
    // Great Rift dark molecular dust lane splitting the Milky Way
    float rift = smoothstep(0.40, 0.74, dust) * exp(-pow(gd.y / 0.09, 2.0));

    // H-alpha magenta star-forming knots & O-III teal emission wisps along galactic plane
    float ha = smoothstep(0.62, 0.88, fbm(gd * 6.4 + vec3(8.1, 2.2, 1.4))) * mwBand;
    float o3 = smoothstep(0.65, 0.90, fbm(gd * 5.2 - vec3(3.4, 1.8, 5.6))) * mwBand;

    // Large & Small Magellanic Clouds
    float lmc = exp(-pow(length(d - normalize(vec3(-0.35, -0.58, -0.73))) / 0.14, 2.0));
    float smc = exp(-pow(length(d - normalize(vec3(-0.18, -0.68, -0.71))) / 0.09, 2.0));

    vec3 deepSpace = vec3(0.006, 0.009, 0.022);
    vec3 mwGlow = mix(vec3(0.06, 0.10, 0.24), vec3(0.20, 0.15, 0.28), neb) * mwBand * (0.62 + 0.78 * neb);
    vec3 bulgeGlow = vec3(0.28, 0.20, 0.12) * bulge * 0.72;
    vec3 emission = vec3(0.24, 0.06, 0.14) * ha * 0.45 + vec3(0.04, 0.16, 0.22) * o3 * 0.35;
    vec3 clouds = vec3(0.16, 0.19, 0.28) * (lmc * 0.42 + smc * 0.28);

    vec3 col = deepSpace + (mwGlow + bulgeGlow + emission + clouds) * (1.0 - rift * 0.68) * clamp(uBrightness, 0.15, 2.2);
    gl_FragColor = vec4(col, 1.0);
  }
`;

export const STARFIELD_VERT = `
  #include <common>
  attribute float aSize;
  attribute float aPhase;
  varying vec3 vColor;
  varying float vPhase;
  varying float vSize;
  uniform float uBrightness;
  uniform float uTime;

  void main() {
    float twinkle = 0.89 + 0.11 * sin(uTime * 1.45 + aPhase * 6.28318);
    vColor = color * uBrightness * twinkle;
    vPhase = aPhase;
    vSize = aSize;
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    gl_PointSize = aSize;
    gl_Position = projectionMatrix * mvPos;
  }
`;

export const STARFIELD_FRAG = `
  precision highp float;
  varying vec3 vColor;
  varying float vPhase;
  varying float vSize;

  void main() {
    vec2 c = gl_PointCoord - vec2(0.5);
    float d = length(c);
    if (d > 0.5) discard;
    float core = exp(-d * d * 36.0);
    float halo = exp(-d * d * 8.5) * 0.44;
    float spike = 0.0;
    if (vSize > 4.2) {
      float sx = exp(-abs(c.y) * 28.0) * exp(-abs(c.x) * 4.8);
      float sy = exp(-abs(c.x) * 28.0) * exp(-abs(c.y) * 4.8);
      spike = (sx + sy) * 0.36;
    }
    float alpha = clamp(core + halo + spike, 0.0, 1.0);
    vec3 col = mix(vColor, vec3(1.0), core * 0.48);
    gl_FragColor = vec4(col * (0.92 + core * 0.65) * (0.95 + 0.05 * vPhase), alpha);
  }
`;

export const SHADED_DEBRIS_VERT = `
  #include <common>
  #include <logdepthbuf_pars_vertex>
  attribute float aSize;
  varying vec3 vColor;
  varying float vShade;
  uniform float uPointSize;
  uniform float uPixelRatio;
  uniform vec3 uStarPos;

  void main() {
    vColor = color;
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vec3 toStar = normalize(uStarPos - wp.xyz);
    vec3 toCam = normalize(cameraPosition - wp.xyz);
    // Lambertian + subtle opposition surge phase shading for rocky/icy belt bodies
    float phase = 0.5 + 0.5 * dot(toStar, toCam);
    vShade = 0.24 + 0.76 * pow(max(0.0, phase), 0.72);
    vec4 mvPos = viewMatrix * wp;
    float rawSz = (uPointSize * max(0.35, aSize) * uPixelRatio) / max(0.08, -mvPos.z);
    gl_PointSize = clamp(rawSz, 1.3, 4.8);
    gl_Position = projectionMatrix * mvPos;
    #include <logdepthbuf_vertex>
  }
`;

export const SHADED_DEBRIS_FRAG = `
  precision highp float;
  #include <common>
  #include <logdepthbuf_pars_fragment>
  varying vec3 vColor;
  varying float vShade;

  void main() {
    vec2 c = gl_PointCoord - vec2(0.5);
    float d = length(c);
    if (d > 0.5) discard;
    float body = smoothstep(0.5, 0.18, d);
    // Subtle sunlit spherical limb relief
    float z = sqrt(max(0.0, 0.25 - dot(c, c)));
    float limb = 0.58 + 0.42 * (z * 2.0);
    gl_FragColor = vec4(vColor * vShade * limb, body * 0.92);
    #include <logdepthbuf_fragment>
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
    float minSz = (aKind > 0.5 && aKind < 1.5) ? 9.0 : 2.0;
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
      // Painterly multi-lobed ionized nebula / silicate vapor wisp (never uniform circular dots!)
      float ang = atan(c.y, c.x);
      float wisp = 0.68 + 0.24 * sin(ang * 3.0 + vColor.r * 9.0) + 0.16 * cos(ang * 5.0 - vColor.b * 11.0);
      float radial = d / max(0.35, wisp);
      float cloud = exp(-radial * radial * 6.8) * pow(max(0.0, 1.0 - radial * 1.9), 1.35);
      float coreHot = exp(-d * d * 18.0) * 0.14;
      gl_FragColor = vec4(vColor * (0.94 + coreHot * 1.4), clamp(cloud * 0.28 + coreHot, 0.0, 0.34));
    } else if (vKind >= 1.5) {
      float core = exp(-d * d * 22.0);
      float spikeX = exp(-abs(c.y) * 28.0) * exp(-abs(c.x) * 6.5);
      float spikeY = exp(-abs(c.x) * 28.0) * exp(-abs(c.y) * 6.5);
      float glow = clamp(core + (spikeX + spikeY) * 0.45, 0.0, 1.25);
      vec3 col = mix(vColor, vec3(1.0), core * 0.55);
      gl_FragColor = vec4(col * (1.2 + core * 0.6), clamp(glow, 0.0, 0.95));
    } else {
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

// TRUE 3D GARGANTUA BLACK HOLE GEODESIC RAYMARCHER
export const BLACK_HOLE_RAYMARCH_VERT = `
  #include <common>
  #include <logdepthbuf_pars_vertex>
  varying vec3 vLocalPos;
  void main() {
    vLocalPos = position;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    #include <logdepthbuf_vertex>
  }
`;

export const BLACK_HOLE_RAYMARCH_FRAG = `
  precision highp float;
  #include <common>
  #include <logdepthbuf_pars_fragment>
  varying vec3 vLocalPos;

  uniform vec3 uCamLocal;
  uniform float uTime;
  uniform vec3 uInnerColor;
  uniform vec3 uOuterColor;
  uniform float uIntensity;
  uniform float uDiskTilt;
  uniform int uSteps;

  float bhHash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }

  float bhNoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(bhHash(i), bhHash(i + vec2(1.0, 0.0)), f.x),
      mix(bhHash(i + vec2(0.0, 1.0)), bhHash(i + vec2(1.0, 1.0)), f.x),
      f.y
    );
  }

  float bhFbm(vec2 p) {
    float s = 0.0;
    float a = 0.5;
    for (int i = 0; i < 3; i++) {
      s += a * bhNoise(p);
      p *= 2.07;
      a *= 0.5;
    }
    return s;
  }

  vec3 rotX(vec3 v, float a) {
    float c = cos(a);
    float s = sin(a);
    return vec3(v.x, v.y * c - v.z * s, v.y * s + v.z * c);
  }

  void main() {
    vec3 ro = uCamLocal;
    vec3 rd = normalize(vLocalPos - uCamLocal);

    // Advance ray start to unit bounding sphere entry when camera is outside
    float rCam = length(ro);
    if (rCam > 1.0) {
      float b = dot(ro, rd);
      float c = dot(ro, ro) - 1.0;
      float disc = max(0.0, b * b - c);
      float tEnter = max(0.0, -b - sqrt(disc));
      ro = ro + rd * tEnter;
    }

    vec3 pos = rotX(ro, uDiskTilt);
    vec3 dir = normalize(rotX(rd, uDiskTilt));
    vec3 rd0 = dir;

    const float rs = 0.185;
    vec3 accum = vec3(0.0);
    float trans = 1.0;
    float hitHorizon = 0.0;
    float minR = 10.0;

    for (int i = 0; i < 64; i++) {
      if (i >= uSteps) break;
      float r2 = dot(pos, pos);
      float r = sqrt(max(r2, 1e-5));
      minR = min(minR, r);

      if (r < rs) {
        hitHorizon = 1.0;
        break;
      }
      if (r > 1.18 && i > 4) break;

      // Schwarzschild photon geodesic acceleration: -1.5 * h^2 * pos / r^5
      vec3 h = cross(pos, dir);
      float h2 = dot(h, h);
      vec3 acc = -1.5 * h2 * pos / pow(max(r2, 0.002), 2.5);

      float ds = clamp(r * 0.085, 0.018, 0.11);
      vec3 prevPos = pos;
      vec3 nextDir = normalize(dir + acc * ds);
      pos = pos + (dir + nextDir) * (0.5 * ds);
      dir = nextDir;

      // Equatorial accretion disk crossing check
      if (prevPos.y * pos.y <= 0.0) {
        float denom = pos.y - prevPos.y;
        float tHit = abs(denom) > 1e-6 ? clamp(-prevPos.y / denom, 0.0, 1.0) : 0.5;
        vec3 pHit = mix(prevPos, pos, tHit);
        float rHit = length(pHit.xz);
        if (rHit > 0.24 && rHit < 0.94) {
          float ang = atan(pHit.z, pHit.x);
          float swirlCoord = ang + 11.2 / pow(max(0.24, rHit), 0.85) - uTime * 2.4;
          float n1 = bhFbm(vec2(cos(swirlCoord) * 2.4 + rHit * 7.5, sin(swirlCoord) * 2.4 + rHit * 7.5));
          float dustLanes = 0.56 + 0.44 * sin(rHit * 74.0 - uTime * 1.9 + n1 * 3.4);
          float radialFade = smoothstep(0.24, 0.29, rHit) * (1.0 - smoothstep(0.60, 0.94, rHit));
          float iscoSurge = exp(-pow((rHit - 0.268) / 0.030, 2.0)) * 1.15;

          // Strong relativistic Doppler beaming: blazing blue-white approaching vs deep amber receding
          vec3 vDisk = normalize(vec3(-pHit.z, 0.0, pHit.x));
          float betaDot = dot(vDisk, -dir);
          float doppler = pow(clamp(1.0 + 0.62 * betaDot, 0.24, 1.92), 1.95);

          vec3 hotTint = mix(uInnerColor, vec3(0.82, 0.95, 1.0), clamp(betaDot, 0.0, 1.0) * 0.72);
          vec3 coolTint = mix(uOuterColor, vec3(0.96, 0.28, 0.06), clamp(-betaDot, 0.0, 1.0) * 0.72);
          vec3 diskCol = mix(hotTint, coolTint, smoothstep(0.26, 0.84, rHit));
          float density = clamp((radialFade * (0.48 + 0.88 * n1) * dustLanes + iscoSurge) * uIntensity, 0.0, 1.32);

          accum += trans * diskCol * density * doppler * (1.24 + iscoSurge * 0.85);
          trans *= (1.0 - clamp(density * 0.74, 0.0, 0.94));
        }
      }

      // Soft volumetric corona haze hugging the ISCO and photon sphere
      float glowShell = exp(-pow((r - 0.275) / 0.08, 2.0)) * exp(-abs(pos.y) * 9.0) * 0.024;
      accum += trans * mix(uInnerColor, uOuterColor, 0.5) * glowShell * uIntensity;
    }

    // Razor-sharp Photon Sphere Ring + gravitationally lensed Einstein Ring background shimmer
    float photonRing = exp(-pow((minR - 0.275) / 0.020, 2.0)) * (1.0 - hitHorizon * 0.30);
    float einsteinShimmer = exp(-pow((minR - 0.39) / 0.085, 2.0)) * (1.0 - hitHorizon) * 0.24;
    if (hitHorizon < 0.5) {
      float bend = clamp(length(dir - rd0) * 1.8, 0.0, 1.0);
      vec2 starCell = floor(vec2(atan(dir.z, dir.x) * 32.0, dir.y * 42.0));
      float lensedStar = pow(bhHash(starCell), 28.0) * bend * 1.35;
      float lensedBand = exp(-pow(dir.y * 4.5, 2.0)) * (0.14 + 0.22 * bhFbm(dir.xz * 4.0)) * bend;
      accum += trans * (vec3(0.88, 0.94, 1.0) * lensedStar + vec3(0.45, 0.56, 0.88) * lensedBand);
    }
    accum += trans * mix(uInnerColor, vec3(1.0, 0.98, 0.92), 0.75) * photonRing * 1.12 * uIntensity;
    accum += trans * uInnerColor * einsteinShimmer * uIntensity;

    float alpha = hitHorizon > 0.5 ? 1.0 : clamp(1.0 - trans + photonRing * 0.92 + einsteinShimmer, 0.0, 0.98);
    if (alpha < 0.01) discard;
    gl_FragColor = vec4(accum, alpha);
    #include <logdepthbuf_fragment>
  }
`;

export const COMET_COMA_FRAG = `
  precision highp float;
  #include <common>
  #include <logdepthbuf_pars_fragment>
  varying vec2 vUv;
  uniform float uTime;
  uniform float uActivity;
  uniform vec3 uColor;

  void main() {
    vec2 p = vUv * 2.0 - 1.0;
    float d = length(p);
    if (d > 1.0) discard;
    float ang = atan(p.y, p.x);
    float wisp = 0.78 + 0.22 * sin(ang * 6.0 + uTime * 2.2 - d * 5.0);
    float core = exp(-d * d * 16.0);
    float coma = pow(max(0.0, 1.0 - d), 2.5) * wisp * 0.75;
    vec3 col = mix(uColor, vec3(0.92, 1.0, 0.98), clamp(core * 0.8, 0.0, 1.0));
    float alpha = clamp((core + coma) * uActivity * 0.88, 0.0, 0.94);
    gl_FragColor = vec4(col * (1.1 + core * 0.5), alpha);
    #include <logdepthbuf_fragment>
  }
`;

export const COMET_TAIL_VERT = `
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

export const COMET_TAIL_FRAG = `
  precision highp float;
  #include <common>
  #include <logdepthbuf_pars_fragment>
  varying vec2 vUv;
  varying vec3 vNormalWorld;
  varying vec3 vPosWorld;
  uniform float uTime;
  uniform float uActivity;
  uniform float uMode; // 0.0 = straight electric-blue Ion tail, 1.0 = warm curved Dust tail

  void main() {
    vec3 N = normalize(vNormalWorld);
    vec3 V = normalize(cameraPosition - vPosWorld);
    float softEdge = pow(abs(dot(N, V)), 1.15);
    // vUv.y = 0 at tip, 1 at coma base (Three.js Cylinder/Cone orientation)
    float along = 1.0 - vUv.y;
    float baseBoost = smoothstep(0.0, 0.06, along);
    float tipFade = pow(max(0.0, 1.0 - along), uMode < 0.5 ? 1.55 : 2.1);

    float wave = 0.72 + 0.28 * sin(along * 24.0 - uTime * (uMode < 0.5 ? 9.5 : 3.2) + vUv.x * 12.566);
    float fibers = uMode < 0.5
      ? (0.62 + 0.38 * pow(0.5 + 0.5 * sin(vUv.x * 44.0 + along * 8.0 - uTime * 2.2), 2.0))
      : (0.78 + 0.22 * sin(vUv.x * 18.0 - along * 3.0));
    vec3 col = uMode < 0.5
      ? mix(vec3(0.18, 0.58, 1.0), vec3(0.72, 0.96, 1.0), (1.0 - along) * 0.80)
      : mix(vec3(0.95, 0.84, 0.62), vec3(1.0, 0.98, 0.92), (1.0 - along) * 0.58);

    float alpha = softEdge * baseBoost * tipFade * wave * fibers * clamp(uActivity, 0.05, 1.35) * (uMode < 0.5 ? 0.74 : 0.50);
    if (alpha < 0.01) discard;
    gl_FragColor = vec4(col * (1.18 + (1.0 - along) * 0.55), clamp(alpha, 0.0, 0.90));
    #include <logdepthbuf_fragment>
  }
`;

export const VOLUMETRIC_JET_VERT = `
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

export const VOLUMETRIC_JET_FRAG = `
  precision highp float;
  #include <common>
  #include <logdepthbuf_pars_fragment>
  varying vec2 vUv;
  varying vec3 vNormalWorld;
  varying vec3 vPosWorld;
  uniform vec3 uColor;
  uniform float uTime;
  uniform float uIntensity;

  void main() {
    vec3 N = normalize(vNormalWorld);
    vec3 V = normalize(cameraPosition - vPosWorld);
    float core = pow(abs(dot(N, V)), 1.05);
    float edge = pow(abs(dot(N, V)), 0.45);
    float helix = 0.65 + 0.35 * sin(vUv.y * 32.0 - uTime * 11.0 + vUv.x * 18.85);
    float knots = 0.68 + 0.32 * sin(vUv.y * 14.0 - uTime * 6.4);
    float tipFade = smoothstep(0.0, 0.08, vUv.y) * (1.0 - smoothstep(0.35, 1.0, vUv.y));
    vec3 col = mix(uColor, vec3(1.0, 0.98, 1.0), clamp(core * 0.85, 0.0, 1.0));
    float alpha = (edge * 0.42 + core * 0.58) * helix * knots * tipFade * uIntensity;
    if (alpha < 0.01) discard;
    gl_FragColor = vec4(col * (1.35 + core * 0.75), clamp(alpha, 0.0, 0.90));
    #include <logdepthbuf_fragment>
  }
`;

export const MASS_STREAM_VERT = `
  #include <common>
  #include <logdepthbuf_pars_vertex>
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    #include <logdepthbuf_vertex>
  }
`;

export const MASS_STREAM_FRAG = `
  precision highp float;
  #include <common>
  #include <logdepthbuf_pars_fragment>
  varying vec2 vUv;
  uniform float uTime;
  uniform vec3 uColor;

  void main() {
    float packet1 = pow(0.5 + 0.5 * sin(vUv.x * 26.0 - uTime * 7.5), 3.0);
    float packet2 = pow(0.5 + 0.5 * sin(vUv.x * 48.0 - uTime * 13.0 + 1.4), 4.0);
    float ends = smoothstep(0.0, 0.12, vUv.x) * (1.0 - smoothstep(0.88, 1.0, vUv.x));
    float core = 0.38 + 0.62 * packet1 + 0.35 * packet2;
    vec3 col = mix(uColor, vec3(1.0, 0.96, 0.9), clamp(packet2 * 0.7, 0.0, 1.0));
    gl_FragColor = vec4(col * (1.15 + core * 0.4), clamp(core * ends * 0.85, 0.0, 0.95));
    #include <logdepthbuf_fragment>
  }
`;

export const RING_BOULDERS_VERT = `
  #include <common>
  #include <logdepthbuf_pars_vertex>
  attribute vec4 aOrbit; // x=radiusNorm, y=initialAngle, z=yOffset, w=size
  varying float vShade;
  varying float vSparkle;
  uniform float uTime;
  uniform float uPixelRatio;
  uniform vec3 uStarDirLocal;

  void main() {
    float ang = aOrbit.y + uTime * 0.42 / pow(max(1.05, aOrbit.x), 1.5);
    vec3 localPos = vec3(cos(ang) * aOrbit.x, aOrbit.z, sin(ang) * aOrbit.x);

    // Analytical cylindrical planetary shadow test in planet-local space
    float proj = dot(localPos, uStarDirLocal);
    float shadow = 1.0;
    if (proj < 0.0) {
      float perp = length(localPos - uStarDirLocal * proj);
      shadow = smoothstep(0.92, 1.06, perp);
    }
    vShade = 0.12 + 0.88 * shadow;
    vSparkle = 0.65 + 0.35 * sin(uTime * 3.8 + aOrbit.y * 19.0);

    vec4 mvPos = modelViewMatrix * vec4(localPos, 1.0);
    gl_PointSize = clamp((aOrbit.w * 28.0 * uPixelRatio) / max(0.08, -mvPos.z), 1.4, 7.5);
    gl_Position = projectionMatrix * mvPos;
    #include <logdepthbuf_vertex>
  }
`;

export const RING_BOULDERS_FRAG = `
  precision highp float;
  #include <common>
  #include <logdepthbuf_pars_fragment>
  varying float vShade;
  varying float vSparkle;
  uniform vec3 uColor;

  void main() {
    vec2 c = gl_PointCoord - vec2(0.5);
    float d = length(c);
    if (d > 0.5) discard;
    float chip = smoothstep(0.5, 0.12, d);
    vec3 col = mix(uColor, vec3(1.0, 0.98, 0.95), 0.35 * vSparkle) * vShade;
    gl_FragColor = vec4(col, chip * 0.88);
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
  uniform float uProgress;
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

  float ridged3(vec3 p) {
    float s = 0.0;
    float a = 0.5;
    for (int i = 0; i < 3; i++) {
      float n = noise3(p);
      float r = 1.0 - abs(2.0 * n - 1.0);
      s += a * r * r;
      p *= 2.13;
      a *= 0.5;
    }
    return s;
  }

  void main() {
    vec3 N = normalize(vNormalWorld);
    vec3 V = normalize(cameraPosition - vPosWorld);
    float fresnel = pow(clamp(1.0 - abs(dot(N, V)), 0.0, 1.0), 1.6);

    // Cellular Rayleigh-Taylor filamentary tendrils across expanding blast shell
    float baseFil = 0.55 * noise3(vLocalPos * 4.2 + vec3(uTime * 0.25))
                  + 0.45 * noise3(vLocalPos * 10.5 - vec3(uTime * 0.4));
    float rtFil = ridged3(vLocalPos * 5.8 + vec3(baseFil * 1.4, uTime * 0.18, -uTime * 0.14));
    float filamentMask = 0.32 + 0.98 * smoothstep(0.24, 0.80, baseFil * 0.45 + rtFil * 0.65);

    // Hotter shock-breakout core flash followed by delicate expanding shell
    float flash = exp(-pow(uProgress / 0.085, 2.0));
    float fade = (1.0 - smoothstep(0.20, 1.0, uProgress)) * (0.28 + 0.72 * fresnel);

    vec3 baseCol = mix(uColorPrimary, uColorSecondary, smoothstep(0.22, 0.82, rtFil));
    vec3 finalCol = mix(baseCol, vec3(1.0, 0.98, 0.93), clamp(flash * 0.92 + smoothstep(0.75, 0.98, rtFil) * 0.32, 0.0, 1.0));
    float alpha = clamp((fade * filamentMask + flash * 0.62) * 0.92, 0.0, 0.96);
    if (alpha < 0.01) discard;
    gl_FragColor = vec4(finalCol * (1.28 + flash * 1.65), alpha);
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

// 3D Volumetric Raymarched Nebula Shader (Crab SNR, Ring/Helix, Bipolar Hourglass, Kilonova Torus, Star Nursery, Impact Vapor)
export const VOLUMETRIC_NEBULA_VERT = `
  #include <common>
  #include <logdepthbuf_pars_vertex>
  varying vec3 vLocalPos;
  void main() {
    vLocalPos = position;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    #include <logdepthbuf_vertex>
  }
`;

export const VOLUMETRIC_NEBULA_FRAG = `
  precision highp float;
  #include <common>
  #include <logdepthbuf_pars_fragment>
  varying vec3 vLocalPos;

  uniform vec3 uCamLocal;
  uniform float uTime;
  uniform float uAge;
  uniform float uStyle; // 0=crab_snr, 1=planetary_ring, 2=bipolar_hourglass, 3=kilonova_torus, 4=star_nursery, 5=impact_vapor
  uniform vec3 uPrimaryColor;
  uniform vec3 uSecondaryColor;
  uniform vec3 uTertiaryColor;
  uniform float uDensity;
  uniform float uSeed;
  uniform int uSteps;

  float nHash(vec3 p) {
    p = fract(p * 0.3183099 + vec3(0.11, 0.17, 0.23));
    p *= 17.0;
    return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
  }

  float nNoise(vec3 x) {
    vec3 i = floor(x);
    vec3 f = fract(x);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(mix(nHash(i + vec3(0,0,0)), nHash(i + vec3(1,0,0)), f.x),
          mix(nHash(i + vec3(0,1,0)), nHash(i + vec3(1,1,0)), f.x), f.y),
      mix(mix(nHash(i + vec3(0,0,1)), nHash(i + vec3(1,0,1)), f.x),
          mix(nHash(i + vec3(0,1,1)), nHash(i + vec3(1,1,1)), f.x), f.y), f.z
    );
  }

  float nebFbm(vec3 p) {
    float s = 0.0;
    float a = 0.5;
    for (int i = 0; i < 3; i++) {
      s += a * nNoise(p);
      p *= 2.06;
      a *= 0.5;
    }
    return s;
  }

  float nebRidged(vec3 p) {
    float s = 0.0;
    float a = 0.52;
    for (int i = 0; i < 3; i++) {
      float n = nNoise(p);
      float r = 1.0 - abs(2.0 * n - 1.0);
      s += a * r * r;
      p *= 2.12;
      a *= 0.48;
    }
    return s;
  }

  void main() {
    vec3 ro = uCamLocal;
    vec3 rd = normalize(vLocalPos - uCamLocal);

    // Analytic unit-sphere entry/exit bounds
    float b = dot(ro, rd);
    float c = dot(ro, ro) - 1.0;
    float disc = b * b - c;
    if (disc <= 0.0) discard;
    float sq = sqrt(disc);
    float tEnter = max(0.0, -b - sq);
    float tExit = -b + sq;
    if (tExit <= tEnter) discard;

    float totalDist = min(2.0, tExit - tEnter);
    float stepLen = totalDist / float(max(8, uSteps));
    // Per-ray tiny jitter eliminates concentric raymarch slicing
    float jitter = nHash(vLocalPos * 29.0 + vec3(uSeed)) * stepLen;

    vec3 accum = vec3(0.0);
    float trans = 1.0;
    vec3 seedOff = vec3(uSeed * 3.17, uSeed * 1.91, -uSeed * 2.43);
    float drift = uTime * 0.035;

    for (int i = 0; i < 28; i++) {
      if (i >= uSteps) break;
      float t = tEnter + jitter + (float(i) + 0.5) * stepLen;
      if (t > tExit) break;
      vec3 p = ro + rd * t;
      float r = length(p);
      if (r > 0.99) continue;

      vec3 warp = vec3(
        nebFbm(p * 2.6 + seedOff + vec3(drift, 0.0, -drift * 0.7)),
        nebFbm(p * 2.6 + seedOff + vec3(4.1, drift * 0.6, 1.3)),
        nebFbm(p * 2.6 + seedOff + vec3(-2.3, 1.7, drift * 0.8))
      );
      vec3 wp = p * 3.2 + (warp - 0.5) * 1.45 + seedOff * 0.4;
      float fil = nebRidged(wp);
      float soft = nebFbm(wp * 0.85 - vec3(drift * 0.5));

      float dens = 0.0;
      vec3 emitCol = uPrimaryColor;
      float outerFade = smoothstep(0.99, 0.66, r);

      if (uStyle < 0.5) {
        // 0: Crab-like Supernova Remnant (synchrotron pulsar-wind core + Rayleigh-Taylor filament shell)
        float shell = exp(-pow((r - 0.68) / 0.20, 2.0));
        float coreWind = exp(-r * r * 7.5);
        float rtWeb = smoothstep(0.32, 0.86, fil) * shell;
        dens = (rtWeb * 1.45 + coreWind * 0.55 + soft * shell * 0.35) * outerFade;
        vec3 outerBlue = mix(uPrimaryColor, uSecondaryColor, smoothstep(0.38, 0.82, fil));
        emitCol = mix(outerBlue, uTertiaryColor, clamp(coreWind * 1.15, 0.0, 1.0));
      } else if (uStyle < 1.5) {
        // 1: Planetary Ring / Helix Nebula (bright O-III inner barrel -> gold -> crimson N-II rim)
        float rho = length(p.xz);
        float torus = exp(-pow((rho - 0.56) / 0.19, 2.0)) * exp(-pow(p.y / 0.36, 2.0));
        float innerGlow = exp(-pow((rho - 0.26) / 0.22, 2.0)) * exp(-pow(p.y / 0.28, 2.0));
        float knots = smoothstep(0.36, 0.88, fil);
        dens = (torus * (0.45 + 1.15 * knots) + innerGlow * 0.48) * outerFade;
        vec3 rimCol = mix(uSecondaryColor, uTertiaryColor, smoothstep(0.45, 0.72, rho));
        emitCol = mix(uPrimaryColor, rimCol, smoothstep(0.28, 0.64, rho));
      } else if (uStyle < 2.5) {
        // 2: Bipolar Hourglass (Eta Carinae / Hypernova twin pinched lobes + waist ring)
        float absY = abs(p.y);
        float rho = length(p.xz);
        float lobeR = 0.12 + 0.52 * smoothstep(0.0, 0.72, absY);
        float lobeShell = exp(-pow((rho - lobeR) / 0.16, 2.0)) * smoothstep(0.95, 0.70, absY);
        float waist = exp(-pow((rho - 0.26) / 0.09, 2.0)) * exp(-pow(absY / 0.09, 2.0));
        dens = ((lobeShell * (0.35 + 1.1 * smoothstep(0.3, 0.86, fil))) + waist * 1.1) * outerFade;
        emitCol = mix(uPrimaryColor, uSecondaryColor, smoothstep(0.15, 0.78, absY));
        emitCol = mix(emitCol, uTertiaryColor, clamp(waist * 1.15, 0.0, 1.0));
      } else if (uStyle < 3.5) {
        // 3: Kilonova r-Process Torus + Polar Lanthanide-Free Blue/Violet Winds
        float rho = length(p.xz);
        float absY = abs(p.y);
        float torus = exp(-pow((rho - 0.52) / 0.22, 2.0)) * exp(-pow(absY / 0.24, 2.0));
        float polarWind = exp(-pow(rho / 0.24, 2.0)) * smoothstep(0.92, 0.22, absY);
        float swirl = smoothstep(0.30, 0.82, soft * 0.55 + fil * 0.55);
        dens = (torus * (0.55 + 0.9 * swirl) + polarWind * 0.72) * outerFade;
        emitCol = mix(uPrimaryColor, uSecondaryColor, clamp(polarWind * 1.3, 0.0, 1.0));
        emitCol = mix(emitCol, uTertiaryColor, clamp(exp(-r * 3.8), 0.0, 0.85));
      } else if (uStyle < 4.5) {
        // 4: Orion / Pillars-of-Creation Towering Molecular Star Nursery
        float cavity = smoothstep(0.08, 0.42, r) * outerFade;
        float billow = smoothstep(0.28, 0.78, soft * 0.65 + fil * 0.45);
        float pillars = smoothstep(0.42, 0.86, nebRidged(wp * 0.72 + vec3(0.0, -p.y * 1.4, 0.0)));
        dens = (billow * 0.65 + pillars * 0.95) * cavity;
        vec3 dustBlend = mix(uPrimaryColor, uSecondaryColor, smoothstep(0.25, 0.75, warp.y));
        emitCol = mix(dustBlend, uTertiaryColor, clamp(exp(-r * r * 3.6) * 0.9 + (1.0 - warp.x) * 0.35, 0.0, 1.0));
      } else {
        // 5: Impact Silicate-Vapor Plume (fades gracefully with age)
        float plume = smoothstep(0.26, 0.80, soft * 0.7 + fil * 0.42) * outerFade;
        float fadeAge = clamp(1.0 - uAge / 28.0, 0.0, 1.0);
        dens = plume * fadeAge * 0.95;
        emitCol = mix(uTertiaryColor, mix(uSecondaryColor, uPrimaryColor, smoothstep(0.35, 0.78, soft)), clamp(1.0 - uAge / 14.0, 0.0, 1.0));
      }

      float sampleAlpha = clamp(dens * uDensity * stepLen * 1.35, 0.0, 0.65);
      accum += trans * emitCol * sampleAlpha * (1.12 + 0.45 * fil);
      trans *= (1.0 - sampleAlpha * 0.55);
      if (trans < 0.04) break;
    }

    float finalAlpha = clamp(1.0 - trans, 0.0, 0.94);
    if (finalAlpha < 0.008) discard;
    gl_FragColor = vec4(accum, finalAlpha);
    #include <logdepthbuf_fragment>
  }
`;

// Screen-space Cinema & Scientific Multi-Spectral Post-Processing ShaderPass
export const CINEMATIC_POST_SHADER = {
  uniforms: {
    tDiffuse: { value: null },
    uSpectralMode: { value: 0.0 }, // 0=vis, 1=IR, 2=UV, 3=Xray, 4=Gamma, 5=Radio, 6=GW
    uRelativistic: { value: 0.0 },
    uImpactFlash: { value: 0.0 },
    uVignette: { value: 0.12 },
    uTime: { value: 0.0 },
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    precision highp float;
    uniform sampler2D tDiffuse;
    uniform float uSpectralMode;
    uniform float uRelativistic;
    uniform float uImpactFlash;
    uniform float uVignette;
    uniform float uTime;
    varying vec2 vUv;

    vec3 rampIronbow(float l) {
      vec3 c0 = vec3(0.02, 0.01, 0.08);
      vec3 c1 = vec3(0.45, 0.04, 0.36);
      vec3 c2 = vec3(0.92, 0.24, 0.08);
      vec3 c3 = vec3(1.0, 0.84, 0.20);
      vec3 c4 = vec3(1.0, 0.99, 0.94);
      if (l < 0.25) return mix(c0, c1, l * 4.0);
      if (l < 0.55) return mix(c1, c2, (l - 0.25) / 0.30);
      if (l < 0.82) return mix(c2, c3, (l - 0.55) / 0.27);
      return mix(c3, c4, (l - 0.82) / 0.18);
    }

    vec3 rampUv(float l) {
      return mix(vec3(0.02, 0.01, 0.10), mix(vec3(0.28, 0.18, 0.95), vec3(0.76, 0.92, 1.0), smoothstep(0.45, 1.0, l)), smoothstep(0.0, 0.65, l));
    }

    vec3 rampXray(float l) {
      vec3 a = mix(vec3(0.01, 0.03, 0.09), vec3(0.08, 0.68, 0.96), smoothstep(0.0, 0.52, l));
      return mix(a, vec3(1.0, 0.92, 0.62), smoothstep(0.55, 1.0, l));
    }

    vec3 rampGamma(float l) {
      vec3 a = mix(vec3(0.03, 0.01, 0.06), vec3(0.86, 0.12, 0.68), smoothstep(0.0, 0.45, l));
      return mix(a, vec3(1.0, 0.86, 0.32), smoothstep(0.52, 1.0, l));
    }

    vec3 rampRadio(float l) {
      vec3 a = mix(vec3(0.01, 0.05, 0.05), vec3(0.06, 0.72, 0.56), smoothstep(0.0, 0.58, l));
      return mix(a, vec3(0.72, 1.0, 0.92), smoothstep(0.62, 1.0, l));
    }

    vec3 rampGw(float l) {
      vec3 a = mix(vec3(0.02, 0.01, 0.07), vec3(0.48, 0.24, 0.92), smoothstep(0.0, 0.55, l));
      return mix(a, vec3(0.32, 0.94, 0.98), smoothstep(0.58, 1.0, l));
    }

    void main() {
      vec2 centered = vUv - 0.5;
      float dist = length(centered);

      // Subtle relativistic radial chromatic aberration & lensing shift
      vec3 col;
      if (uRelativistic > 0.5) {
        vec2 shift = centered * dist * 0.016 * (1.0 + 0.06 * sin(uTime * 1.4));
        col.r = texture2D(tDiffuse, vUv + shift).r;
        col.g = texture2D(tDiffuse, vUv).g;
        col.b = texture2D(tDiffuse, vUv - shift).b;
      } else {
        col = texture2D(tDiffuse, vUv).rgb;
      }

      // True GPU false-color scientific telescope bands
      if (uSpectralMode > 0.5) {
        float lum = clamp(dot(col, vec3(0.299, 0.587, 0.114)) * 1.45, 0.0, 1.0);
        lum = pow(lum, 0.85);
        if (uSpectralMode < 1.5) col = rampIronbow(lum);
        else if (uSpectralMode < 2.5) col = rampUv(lum);
        else if (uSpectralMode < 3.5) col = rampXray(lum);
        else if (uSpectralMode < 4.5) col = rampGamma(lum);
        else if (uSpectralMode < 5.5) col = rampRadio(lum);
        else col = rampGw(lum);
      }

      // Impact / supernova HDR flash pulse
      if (uImpactFlash > 0.002) {
        col += vec3(1.0, 0.93, 0.82) * uImpactFlash * 0.42;
      }

      // Subtle optical lens vignette
      float vig = 1.0 - smoothstep(0.45, 0.98, dist) * clamp(uVignette, 0.0, 0.5);
      col *= vig;

      gl_FragColor = vec4(col, 1.0);
    }
  `,
};
