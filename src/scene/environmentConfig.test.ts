import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_BACKGROUND_CONFIG,
  DEFAULT_STARLIGHT_CONFIG,
  resolveBackdropFogDensity,
  resolveStarlightCount,
  resolveStarlightSpeed,
  sanitizeBackgroundConfig,
  sanitizeStarlightConfig,
} from './environmentConfig';

test('starlight count scales monotonically with density and quality level', () => {
  const lowSparse = resolveStarlightCount('sparse', 'low');
  const balSparse = resolveStarlightCount('sparse', 'balanced');
  const ultraSparse = resolveStarlightCount('sparse', 'ultra');
  const ultraMedium = resolveStarlightCount('medium', 'ultra');
  const ultraDense = resolveStarlightCount('dense', 'ultra');

  assert.ok(lowSparse > 0 && lowSparse < balSparse && balSparse < ultraSparse);
  assert.ok(ultraSparse < ultraMedium && ultraMedium < ultraDense);
});

test('starlight speed resolver maps calm < normal < vivid', () => {
  assert.ok(resolveStarlightSpeed('calm') < resolveStarlightSpeed('normal'));
  assert.ok(resolveStarlightSpeed('normal') < resolveStarlightSpeed('vivid'));
});

test('dynamic backdrops reduce fog density compared to theme studio', () => {
  const studioFog = resolveBackdropFogDensity('theme_studio');
  const nebulaFog = resolveBackdropFogDensity('cosmic_nebula');
  const customFog = resolveBackdropFogDensity('custom_image');
  assert.ok(nebulaFog < studioFog);
  assert.equal(nebulaFog, customFog);
});

test('sanitizeBackgroundConfig rejects invalid preset and non-image URLs', () => {
  const fallback = sanitizeBackgroundConfig({
    preset: 'custom_image',
    customImageUrl: 'javascript:alert(1)',
    brightness: 99,
  });
  assert.equal(fallback.preset, DEFAULT_BACKGROUND_CONFIG.preset);
  assert.equal(fallback.customImageUrl, null);
  assert.equal(fallback.brightness, 1.15);

  const validCustom = sanitizeBackgroundConfig({
    preset: 'custom_image',
    customImageUrl: 'data:image/png;base64,iVBORw0KGgo=',
    customImageName: 'nebula.png',
    dynamicMotion: false,
    brightness: 0.72,
  });
  assert.equal(validCustom.preset, 'custom_image');
  assert.equal(validCustom.customImageName, 'nebula.png');
  assert.equal(validCustom.dynamicMotion, false);
  assert.equal(validCustom.brightness, 0.72);
});

test('sanitizeStarlightConfig restores defaults for invalid fields', () => {
  const clean = sanitizeStarlightConfig({
    enabled: false,
    density: 'invalid' as never,
    speed: 'vivid',
    colorTheme: 'ice',
  });
  assert.equal(clean.enabled, false);
  assert.equal(clean.density, DEFAULT_STARLIGHT_CONFIG.density);
  assert.equal(clean.speed, 'vivid');
  assert.equal(clean.colorTheme, 'ice');
});
