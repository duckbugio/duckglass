export type Item = {id: string; title: string};

export function titles(items: Item[]): string[] {
    return items.map((item) => item.title);
}
