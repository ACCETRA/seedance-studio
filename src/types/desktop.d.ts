import type { ConnectionInput, SavedConnection } from "@/lib/connectionCatalog";

declare global {
  interface Window {
    seedanceDesktop?: {
      platform: string;
      window: {
        minimize(): Promise<void>;
        toggleMaximize(): Promise<boolean>;
        close(): Promise<void>;
        isMaximized(): Promise<boolean>;
        onMaximized(callback: (value: boolean) => void): () => void;
      };
      connections: {
        list(): Promise<SavedConnection[]>;
        save(connection: ConnectionInput): Promise<SavedConnection[]>;
        remove(id: string): Promise<SavedConnection[]>;
      };
      openOutputFolder(): Promise<string>;
    };
  }
}

export {};
