type TG = {
  initData: string; initDataUnsafe: { user?: { id: number; first_name?: string; language_code?: string }; start_param?: string };
  ready(): void; expand(): void; requestWriteAccess?(): void; isVersionAtLeast(v: string): boolean;
  HapticFeedback?: { impactOccurred(s: string): void; notificationOccurred(s: string): void };
  BackButton?: { show(): void; hide(): void; onClick(f: () => void): void; offClick(f: () => void): void };
  setHeaderColor?(c: string): void; setBackgroundColor?(c: string): void;
  openTelegramLink?(url: string): void;
  showConfirm?(message: string, cb: (ok: boolean) => void): void;
};
declare global { interface Window { Telegram?: { WebApp: TG } } }

export const tg = window.Telegram?.WebApp;
export const initData = tg?.initData ?? '';
export const inTelegram = initData !== '';
export const tap = () => { if (inTelegram) tg?.HapticFeedback?.impactOccurred('light'); };
export const success = () => { if (inTelegram) tg?.HapticFeedback?.notificationOccurred('success'); };
export const confirmAction = (text: string) =>
  new Promise<boolean>(resolve => {
    if (inTelegram && tg?.showConfirm && tg.isVersionAtLeast('6.2')) tg.showConfirm(text, resolve);
    else resolve(window.confirm(text));
  });
