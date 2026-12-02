// N1ks Engine — движок N1ks Studio. Ядро: цикл, события, время жизни ресурсов; отрисовка поверх Three.js.
// Документация — engine/README.md, пример — engine/examples/empty/.
export const ENGINE_VERSION = '0.6.0';

// ядро
export { Emitter } from './core/events';
export { Scope } from './core/scope';
export type { Disposable, Resource, DisposeReport } from './core/scope';
export { Loop } from './core/loop';
export type { LoopOptions, TickFn, FrameFn } from './core/loop';
export { Schedule, damp, dampAngle, angleDelta, approach } from './core/schedule';
export { Profiler } from './core/profiler';
export { Systems } from './core/systems';
export type { System } from './core/systems';
export type { ProfLine } from './core/profiler';

// отрисовка
export { disposeDeep, disposeMaterial, sweepScene, markShared, isShared, gpuMemory } from './render/dispose';
export type { DisposeStats } from './render/dispose';
export { createRenderer, pixelRatioFor, fitView, warmup } from './render/view';
export type { RendererOptions } from './render/view';
export { AutoQuality } from './render/quality';
export type { AutoQualityOptions } from './render/quality';
export { GeoBuilder, setMaterialClassifier } from './render/geo';
export type { BoxOpts } from './render/geo';
export { InstancePool } from './render/pool';
export type { InstanceHandle } from './render/pool';
export { PostFX } from './render/post';
export { makeWaterMaterial } from './render/water';
export type { WaterOptions, WaterUniforms } from './render/water';

// модели из Blender (.glb)
export { loadModel, forgetModel } from './assets/model';
export type { ModelOptions } from './assets/model';

// ввод
export { Input, readGamepad, deadzone } from './input/input';
export type { InputOptions, PadState } from './input/input';

// звук
export { SoundEngine } from './audio/sound';
export type { SoundOptions, LoopCtl } from './audio/sound';

// сохранения
export { Store, downloadJSON } from './save/store';
export type { StoreOptions, Backup } from './save/store';

// сеть
export { JsonSocket, createApi } from './net/socket';
export type { Msg, SocketOptions, ApiOptions } from './net/socket';

// эффекты
export { GlyphRenderer, GLYPH_CHARS } from './fx/glyphs';
export type { GlyphOptions } from './fx/glyphs';

// интерфейс
export { el, cipherEl } from './ui/dom';
export { installNativeGuards, uiAlert, uiConfirm, uiChoose, upgradeSelects } from './ui/native';

// мир
export { ChunkStreamer } from './world/stream';
export type { StreamHooks, StreamOptions } from './world/stream';
