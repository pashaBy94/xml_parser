/// <reference types="@electron-forge/plugin-vite/forge-vite-env" />
declare module '*.css';

interface XmlOpenResult {
  canceled: boolean;
  filePath?: string;
  fileName?: string;
  content?: string;
  error?: string;
}

interface XmlSaveResult {
  canceled: boolean;
  filePath?: string;
  error?: string;
}

interface Window {
  xmlEditor: {
    openXml(): Promise<XmlOpenResult>;
    saveXml(content: string, defaultName?: string): Promise<XmlSaveResult>;
  };
}
