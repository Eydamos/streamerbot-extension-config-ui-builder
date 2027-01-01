export function download(name: string, text: string): void {
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob([text], { type: "application/json" }));
    link.download = name;
    link.click();
    // The browser needs the address a moment longer than the click.
    setTimeout(() => URL.revokeObjectURL(link.href));
}
