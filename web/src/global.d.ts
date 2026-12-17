export {};

declare global {
  interface Window {
    /** Desktop app bridge (present only inside the Electron window). */
    atelier?: {
      chooseFolder(current?: string): Promise<string | null>;
      restart(): void;
    };
  }
}
