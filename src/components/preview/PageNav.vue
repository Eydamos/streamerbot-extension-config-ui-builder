<script setup lang="ts">
import { computed } from "vue";
import type { Page } from "../../model/types";
import { iconSource, PAGE_ICONS } from "../icons";
import { usePreview, useText } from "./context";
import NodeTools from "./NodeTools.vue";

const props = defineProps<{ selected: Page }>();
const preview = usePreview();
const text = useText();

// The pages below a page show when it or one of them is chosen.
const items = computed(() =>
    preview.drag.list().flatMap(({ node, ghost }) => {
        const page = node as Page;
        const open = !ghost && (page.id === props.selected.id || page.children.includes(props.selected));
        const below = open ? preview.drag.list(page.id).filter((entry) => entry.node.kind === "page") : [];
        return [
            { page, ghost, parentId: undefined as string | undefined },
            ...below.map((entry) => ({ page: entry.node as Page, ghost: entry.ghost, parentId: page.id })),
        ];
    }),
);

// A page is also marked for what is wrong inside it, because only the chosen page shows its content.
function problem(page: Page): string | undefined {
    const inside = (node: Page["children"][number]): boolean =>
        !!preview.problem(node.id) || ("children" in node && node.children.some(inside));
    return preview.problem(page.id) ?? (page.children.some(inside) ? "Problems on this page" : undefined);
}
</script>

<template>
    <nav class="page-nav" aria-label="Pages" @dragover="preview.drag.overList($event)">
        <div
            v-for="{ page, ghost, parentId } in items"
            :key="ghost ? 'ghost' : page.id"
            class="nav-item"
            :class="{
                below: parentId !== undefined,
                selected: page === selected,
                dragged: ghost || preview.drag.dragged.value === page.id,
                invalid: problem(page),
                'drop-target': preview.drag.isTarget(page.id),
            }"
            :data-id="ghost ? undefined : page.id"
            :data-parent="parentId ?? ''"
            :title="problem(page)"
            @dragover="preview.drag.overItem($event, page, parentId)"
        >
            <button
                type="button"
                class="nav-button"
                :aria-current="page === selected ? 'page' : undefined"
                @click="preview.select(page.id)"
            >
                <img v-if="page.icon && PAGE_ICONS[page.icon]" :src="iconSource(PAGE_ICONS[page.icon]!)" alt="" />
                {{ text(page.title) }}
            </button>
            <span v-if="problem(page)" class="sr-only">{{ problem(page) }}</span>
            <NodeTools v-if="!ghost" :node="page" />
        </div>
        <button type="button" class="add-page" @click="preview.addPage()">Add page</button>
    </nav>
</template>
