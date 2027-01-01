/** Focuses an input that appears, unless the value is false. "autofocus" too helps showModal(). */
export const vFocus = {
    mounted: (element: HTMLElement, binding: { value?: boolean }) => {
        if (binding.value !== false) {
            element.focus();
        }
    },
};
