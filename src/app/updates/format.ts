const fmt = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

/** "16 Dec 2026". Fixed locale and UTC so server and browser render the same text. */
export const formatDate = (iso: string) => fmt.format(new Date(iso));
