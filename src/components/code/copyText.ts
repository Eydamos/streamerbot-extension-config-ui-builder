// The clipboard API is not guaranteed under file://, so the selection is the fallback.
export async function copyText(text: string, source: HTMLElement): Promise<boolean> {
    try {
        await navigator.clipboard.writeText(text);
        return true;
    } catch {
        window.getSelection()?.selectAllChildren(source);
        try {
            return document.execCommand("copy");
        } catch {
            return false;
        }
    }
}
