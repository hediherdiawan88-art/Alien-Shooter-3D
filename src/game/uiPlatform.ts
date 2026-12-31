/** Dashboard switches with the actual host/input type, not the viewport width.
 * Android WebView may expose a desktop-size viewport in landscape mode. */
export function isTouchUiEnvironment(userAgent: string, nativeHost: boolean, coarsePointer: boolean): boolean {
 return nativeHost || /Android|iPhone|iPad|iPod/i.test(userAgent) || coarsePointer;
}

export interface SectorZeroNativeHost {
 exitGame: () => void;
}
declare global {
 interface Window { SectorZeroApp?: SectorZeroNativeHost }
}

export function isTouchUi(): boolean {
 return isTouchUiEnvironment(navigator.userAgent, typeof window.SectorZeroApp?.exitGame === 'function',
  window.matchMedia?.('(pointer: coarse)').matches ?? false);
}

/** Give React and the browser one painted loading frame before expensive world construction. */
export function afterOverlayPaint(): Promise<void> {
 return new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
}

/** The immediate procedural fallback keeps a mission playable if the renderer or an asset stalls.
 * Normal completion is driven by the engine, not an artificial progress percentage. */
export async function waitForReady(readiness: Promise<void>, timeoutMs=18000): Promise<boolean> {
 let timer:ReturnType<typeof setTimeout>|undefined;
 try {
   return await Promise.race([
     readiness.then(() => true, () => false),
     new Promise<boolean>(resolve=>{timer=setTimeout(()=>resolve(false),timeoutMs);}),
   ]);
 } finally {
   if(timer!==undefined) clearTimeout(timer);
 }
}
