/** Local image cache (IndexedDB blobs). Images are immutable: new image = new file name. */
export interface ImageStore {
  get(name: string): Promise<Blob | undefined>;
  has(name: string): Promise<boolean>;
  put(name: string, blob: Blob): Promise<void>;
  delete(name: string): Promise<void>;
  list(): Promise<string[]>;
  usage(): Promise<{ count: number; bytes: number }>;
}

export interface ProcessedImage {
  /** File name of the large image, e.g. "<recipeId>-<hash>.webp". */
  name: string;
  thumbName: string;
  blob: Blob;
  thumbBlob: Blob;
  /** Tiny data URL or average colour for the loading placeholder. */
  placeholder: string;
  mime: 'image/webp' | 'image/jpeg';
}
