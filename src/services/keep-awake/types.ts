export interface KeepAwakeController {
  activate(tag: string): Promise<void>;
  deactivate(tag: string): Promise<void>;
}
