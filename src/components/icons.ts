/** The Wpf.Ui symbols that a page can have here, and their files in public/assets/icons. */
export const PAGE_ICONS: Record<string, string> = {
    Home: "home",
    Settings: "settings",
    Globe: "globe",
    Person: "person",
    People: "people",
    Chat: "chat",
    Alert: "alert",
    Star: "star",
    Heart: "heart",
    Gift: "gift",
    Trophy: "trophy",
    Money: "money",
    Clock: "clock",
    Calendar: "calendar",
    Color: "color",
    Speaker2: "speaker_2",
    Mic: "mic",
    Video: "video",
    Link: "link",
    Bot: "bot",
};

export const iconSource = (file: string) => `./assets/icons/${file}_20_regular.svg`;
