export {};

declare global {
  interface Window {
    /** Desktop app bridge (present only inside the Electron window). */
    lighthousecraft?: {
      chooseFolder(current?: string): Promise<string | null>;
      restart(): void;
    };
  }
}
