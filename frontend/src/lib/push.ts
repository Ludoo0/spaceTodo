import { api } from "@/api";

export type PushState =
  | "unsupported" // browser has no Push API (e.g. iOS outside the home screen app)
  | "disabled" // server has no VAPID keys
  | "denied" // user blocked notifications for this site
  | "off"
  | "on";

export function pushSupported(): boolean {
  return (
    "serviceWorker" in navigator &&
    "PushManager" in window &&
    "Notification" in window
  );
}

/** Registers the service worker once at startup. */
export function registerServiceWorker() {
  if (!("serviceWorker" in navigator)) return;
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/sw.js").catch((err) => {
      console.warn("Service Worker konnte nicht registriert werden", err);
    });
  });
}

function urlBase64ToUint8Array(base64: string): Uint8Array<ArrayBuffer> {
  const padding = "=".repeat((4 - (base64.length % 4)) % 4);
  const raw = atob((base64 + padding).replace(/-/g, "+").replace(/_/g, "/"));
  const bytes = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
  return bytes;
}

async function currentSubscription() {
  const registration = await navigator.serviceWorker.ready;
  return registration.pushManager.getSubscription();
}

export async function getPushState(): Promise<PushState> {
  if (!pushSupported()) return "unsupported";
  const config = await api.push.config();
  if (!config.enabled) return "disabled";
  if (Notification.permission === "denied") return "denied";
  const subscription = await currentSubscription();
  if (!subscription) return "off";
  // Make sure the server knows this device (e.g. after a database reset)
  await api.push.subscribe(subscription.toJSON());
  return "on";
}

export async function enablePush(): Promise<PushState> {
  const config = await api.push.config();
  if (!config.enabled || !config.publicKey) return "disabled";
  const permission = await Notification.requestPermission();
  if (permission !== "granted")
    return permission === "denied" ? "denied" : "off";
  const registration = await navigator.serviceWorker.ready;
  const subscription =
    (await registration.pushManager.getSubscription()) ??
    (await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(config.publicKey),
    }));
  await api.push.subscribe(subscription.toJSON());
  return "on";
}

export async function disablePush(): Promise<PushState> {
  const subscription = await currentSubscription();
  if (subscription) {
    await api.push.unsubscribe(subscription.endpoint);
    await subscription.unsubscribe();
  }
  return "off";
}
