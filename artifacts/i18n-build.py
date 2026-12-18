#!/usr/bin/env python3
"""Builds local/js/i18n.js from artifacts/i18n/*.json plus the nav/semantic tables below.
Run from the project root:  python3 artifacts/i18n-build.py
"""
import json, os, re

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA = os.path.join(ROOT, 'artifacts', 'i18n')
OUT = os.path.join(ROOT, 'local', 'js', 'i18n.js')

SUPPORTED = ["en-US", "en-GB", "es", "fr", "de", "pt-BR", "el", "pl"]
LANGUAGE_NAMES = {
    "en-US": "English (US)", "en-GB": "English (UK)", "es": "Español", "fr": "Français",
    "de": "Deutsch", "pt-BR": "Português (Brasil)", "el": "Ελληνικά", "pl": "Polski",
}

NAV_KEYS = ["live", "friends", "history", "session", "seen", "records", "highlights", "clutches", "queues",
            "coach", "rivals", "profile", "team", "maps", "lineups", "deaths", "news", "patches", "esports",
            "store", "loadout", "agents", "pass", "alerts", "crosshairs", "game", "settings"]
GROUP_KEYS = ["play", "results", "maps", "feeds", "tools"]

NAV = {
    "en-US": {
        "nav.live": "Live", "nav.friends": "Friends", "nav.history": "History", "nav.session": "Session",
        "nav.seen": "Seen", "nav.store": "Store", "nav.esports": "Esports", "nav.loadout": "Collection",
        "nav.agents": "Agents", "nav.profile": "Profile", "nav.pass": "Pass", "nav.records": "Records",
        "nav.coach": "Coach", "nav.rivals": "Rivals", "nav.maps": "Maps", "nav.lineups": "Lineups",
        "nav.deaths": "Spots", "nav.clutches": "Clutches", "nav.highlights": "Highlights", "nav.queues": "Queues",
        "nav.team": "Premier", "nav.news": "News", "nav.patches": "Patches", "nav.alerts": "Watch",
        "nav.crosshairs": "Crosshairs", "nav.game": "Game", "nav.settings": "Settings",
        "group.play": "Play", "group.results": "Results", "group.maps": "Maps", "group.feeds": "Feeds", "group.tools": "Tools",
    },
    "es": {
        "nav.live": "En vivo", "nav.friends": "Amigos", "nav.history": "Historial", "nav.session": "Sesión",
        "nav.seen": "Vistos", "nav.store": "Tienda", "nav.esports": "Esports", "nav.loadout": "Colección",
        "nav.agents": "Agentes", "nav.profile": "Perfil", "nav.pass": "Pase", "nav.records": "Récords",
        "nav.coach": "Coach", "nav.rivals": "Rivals", "nav.maps": "Mapas", "nav.lineups": "Lineups",
        "nav.deaths": "Zonas", "nav.clutches": "Clutches", "nav.highlights": "Temps forts", "nav.queues": "Colas",
        "nav.team": "Premier", "nav.news": "Noticias", "nav.patches": "Parches", "nav.alerts": "Seguimiento",
        "nav.crosshairs": "Mirillas", "nav.game": "Juego", "nav.settings": "Ajustes",
        "group.play": "Jugar", "group.results": "Resultados", "group.maps": "Mapas", "group.feeds": "Contenido", "group.tools": "Herramientas",
    },
    "fr": {
        "nav.live": "En direct", "nav.friends": "Amis", "nav.history": "Historique", "nav.session": "Session",
        "nav.seen": "Vus", "nav.store": "Boutique", "nav.esports": "Esports", "nav.loadout": "Collection",
        "nav.agents": "Agents", "nav.profile": "Profil", "nav.pass": "Passe", "nav.records": "Records",
        "nav.coach": "Coach", "nav.rivals": "Rivals", "nav.maps": "Cartes", "nav.lineups": "Lineups",
        "nav.deaths": "Positions", "nav.clutches": "Clutches", "nav.highlights": "Destacados", "nav.queues": "Files",
        "nav.team": "Premier", "nav.news": "Actus", "nav.patches": "Notes de version", "nav.alerts": "Suivi",
        "nav.crosshairs": "Réticules", "nav.game": "Jeu", "nav.settings": "Réglages",
        "group.play": "Jouer", "group.results": "Résultats", "group.maps": "Cartes", "group.feeds": "Flux", "group.tools": "Outils",
    },
    "de": {
        "nav.live": "Live", "nav.friends": "Freunde", "nav.history": "Verlauf", "nav.session": "Sitzung",
        "nav.seen": "Gesehen", "nav.store": "Shop", "nav.esports": "Esports", "nav.loadout": "Sammlung",
        "nav.agents": "Agenten", "nav.profile": "Profil", "nav.pass": "Pass", "nav.records": "Rekorde",
        "nav.coach": "Coach", "nav.rivals": "Rivals", "nav.maps": "Karten", "nav.lineups": "Lineups",
        "nav.deaths": "Orte", "nav.clutches": "Clutches", "nav.highlights": "Highlights", "nav.queues": "Warteschlangen",
        "nav.team": "Premier", "nav.news": "News", "nav.patches": "Patches", "nav.alerts": "Beobachtung",
        "nav.crosshairs": "Fadenkreuze", "nav.game": "Spiel", "nav.settings": "Einstellungen",
        "group.play": "Spielen", "group.results": "Ergebnisse", "group.maps": "Karten", "group.feeds": "Feeds", "group.tools": "Werkzeuge",
    },
    "pt-BR": {
        "nav.live": "Ao vivo", "nav.friends": "Amigos", "nav.history": "Histórico", "nav.session": "Sessão",
        "nav.seen": "Vistos", "nav.store": "Loja", "nav.esports": "Esports", "nav.loadout": "Coleção",
        "nav.agents": "Agentes", "nav.profile": "Perfil", "nav.pass": "Passe", "nav.records": "Recordes",
        "nav.coach": "Coach", "nav.rivals": "Rivals", "nav.maps": "Mapas", "nav.lineups": "Lineups",
        "nav.deaths": "Locais", "nav.clutches": "Clutches", "nav.highlights": "Destaques", "nav.queues": "Filas",
        "nav.team": "Premier", "nav.news": "Notícias", "nav.patches": "Atualizações", "nav.alerts": "Monitorar",
        "nav.crosshairs": "Miras", "nav.game": "Jogo", "nav.settings": "Configurações",
        "group.play": "Jogar", "group.results": "Resultados", "group.maps": "Mapas", "group.feeds": "Feeds", "group.tools": "Ferramentas",
    },
    "el": {
        "nav.live": "Ζωντανά", "nav.friends": "Φίλοι", "nav.history": "Ιστορικό", "nav.session": "Συνεδρία",
        "nav.seen": "Εμφανίσεις", "nav.store": "Κατάστημα", "nav.esports": "Esports", "nav.loadout": "Συλλογή",
        "nav.agents": "Πράκτορες", "nav.profile": "Προφίλ", "nav.pass": "Πάσο", "nav.records": "Ρεκόρ",
        "nav.coach": "Προπονητής", "nav.rivals": "Αντίπαλοι", "nav.maps": "Χάρτες", "nav.lineups": "Lineups",
        "nav.deaths": "Θέσεις", "nav.clutches": "Clutches", "nav.highlights": "Κορυφαία", "nav.queues": "Ουρές",
        "nav.team": "Premier", "nav.news": "Νέα", "nav.patches": "Εκδόσεις", "nav.alerts": "Παρακολούθηση",
        "nav.crosshairs": "Σκοπευτικά", "nav.game": "Παιχνίδι", "nav.settings": "Ρυθμίσεις",
        "group.play": "Παιχνίδι", "group.results": "Αποτελέσματα", "group.maps": "Χάρτες", "group.feeds": "Ροές", "group.tools": "Εργαλεία",
    },
    "pl": {
        "nav.live": "Na żywo", "nav.friends": "Znajomi", "nav.history": "Historia", "nav.session": "Sesja",
        "nav.seen": "Widziani", "nav.store": "Sklep", "nav.esports": "Esports", "nav.loadout": "Kolekcja",
        "nav.agents": "Agenci", "nav.profile": "Profil", "nav.pass": "Przepustka", "nav.records": "Rekordy",
        "nav.coach": "Trener", "nav.rivals": "Rywale", "nav.maps": "Mapy", "nav.lineups": "Lineupy",
        "nav.deaths": "Pozycje", "nav.clutches": "Clutchy", "nav.highlights": "Najlepsze momenty", "nav.queues": "Kolejki",
        "nav.team": "Premier", "nav.news": "Wieści", "nav.patches": "Aktualizacje", "nav.alerts": "Obserwowani",
        "nav.crosshairs": "Celowniki", "nav.game": "Gra", "nav.settings": "Ustawienia",
        "group.play": "Graj", "group.results": "Wyniki", "group.maps": "Mapy", "group.feeds": "Kanały", "group.tools": "Narzędzia",
    },
}
NAV["en-GB"] = dict(NAV["en-US"], **{"nav.patches": "Patch notes"})

EXTRA = {
    "en-US": {
        "status.tab": "{name} tab", "status.update": "Update {version} is available",
        "ui.close": "Close", "ui.save": "Save", "ui.cancel": "Cancel", "ui.loading": "Loading…",
        "ui.search": "Search", "ui.noMatches": "No matches.", "ui.more": "Show more", "ui.less": "Show less",
        "ui.settingsSearch": "Search settings", "ui.resetTab": "Reset this tab", "ui.calendar": "Add VCT calendar",
        "ui.remind": "Remind me one day before", "ui.streamer": "Streamer mode", "ui.sessions": "Session guard",
        "ui.break": "Take a break", "ui.webhook": "Outbound webhooks", "ui.backup": "Local restore points",
        "ui.sync": "Encrypted folder sync", "ui.command": "Command palette",
    },
    "es": {
        "status.tab": "Pestaña {name}", "status.update": "La actualización {version} está disponible",
        "ui.close": "Cerrar", "ui.save": "Guardar", "ui.cancel": "Cancelar", "ui.loading": "Cargando…",
        "ui.search": "Buscar", "ui.noMatches": "Sin resultados.", "ui.more": "Mostrar más", "ui.less": "Mostrar menos",
        "ui.settingsSearch": "Buscar ajustes", "ui.resetTab": "Restablecer esta pestaña", "ui.calendar": "Añadir calendario VCT",
        "ui.remind": "Recordarme un día antes", "ui.streamer": "Modo streamer", "ui.sessions": "Control de sesión",
        "ui.break": "Tomar un descanso", "ui.webhook": "Webhooks salientes", "ui.backup": "Puntos de restauración",
        "ui.sync": "Sincronización cifrada", "ui.command": "Paleta de comandos",
    },
    "fr": {
        "status.tab": "Onglet {name}", "status.update": "La mise à jour {version} est disponible",
        "ui.close": "Fermer", "ui.save": "Enregistrer", "ui.cancel": "Annuler", "ui.loading": "Chargement…",
        "ui.search": "Rechercher", "ui.noMatches": "Aucun résultat.", "ui.more": "Afficher plus", "ui.less": "Afficher moins",
        "ui.settingsSearch": "Rechercher dans les réglages", "ui.resetTab": "Réinitialiser cet onglet", "ui.calendar": "Ajouter le calendrier VCT",
        "ui.remind": "Me rappeler un jour avant", "ui.streamer": "Mode streamer", "ui.sessions": "Garde de session",
        "ui.break": "Faire une pause", "ui.webhook": "Webhooks sortants", "ui.backup": "Points de restauration",
        "ui.sync": "Synchronisation chiffrée", "ui.command": "Palette de commandes",
    },
    "de": {
        "status.tab": "Tab {name}", "status.update": "Update {version} ist verfügbar",
        "ui.close": "Schließen", "ui.save": "Speichern", "ui.cancel": "Abbrechen", "ui.loading": "Wird geladen…",
        "ui.search": "Suchen", "ui.noMatches": "Keine Treffer.", "ui.more": "Mehr anzeigen", "ui.less": "Weniger anzeigen",
        "ui.settingsSearch": "Einstellungen durchsuchen", "ui.resetTab": "Diesen Tab zurücksetzen", "ui.calendar": "VCT-Kalender hinzufügen",
        "ui.remind": "Einen Tag vorher erinnern", "ui.streamer": "Streamer-Modus", "ui.sessions": "Sitzungsschutz",
        "ui.break": "Pause machen", "ui.webhook": "Ausgehende Webhooks", "ui.backup": "Wiederherstellungspunkte",
        "ui.sync": "Verschlüsselte Ordnersynchronisierung", "ui.command": "Befehlspalette",
    },
    "pt-BR": {
        "status.tab": "Aba {name}", "status.update": "A atualização {version} está disponível",
        "ui.close": "Fechar", "ui.save": "Salvar", "ui.cancel": "Cancelar", "ui.loading": "Carregando…",
        "ui.search": "Pesquisar", "ui.noMatches": "Nenhum resultado.", "ui.more": "Mostrar mais", "ui.less": "Mostrar menos",
        "ui.settingsSearch": "Pesquisar configurações", "ui.resetTab": "Redefinir esta aba", "ui.calendar": "Adicionar calendário VCT",
        "ui.remind": "Lembrar um dia antes", "ui.streamer": "Modo streamer", "ui.sessions": "Proteção de sessão",
        "ui.break": "Fazer uma pausa", "ui.webhook": "Webhooks de saída", "ui.backup": "Pontos de restauração",
        "ui.sync": "Sincronização criptografada", "ui.command": "Paleta de comandos",
    },
    "el": {
        "status.tab": "Καρτέλα {name}", "status.update": "Η ενημέρωση {version} είναι διαθέσιμη",
        "ui.close": "Κλείσιμο", "ui.save": "Αποθήκευση", "ui.cancel": "Ακύρωση", "ui.loading": "Φόρτωση…",
        "ui.search": "Αναζήτηση", "ui.noMatches": "Κανένα αποτέλεσμα.", "ui.more": "Περισσότερα", "ui.less": "Λιγότερα",
        "ui.settingsSearch": "Αναζήτηση ρυθμίσεων", "ui.resetTab": "Επαναφορά αυτής της καρτέλας", "ui.calendar": "Προσθήκη ημερολογίου VCT",
        "ui.remind": "Υπενθύμιση μία ημέρα πριν", "ui.streamer": "Λειτουργία streamer", "ui.sessions": "Φύλακας συνεδρίας",
        "ui.break": "Κάνε ένα διάλειμμα", "ui.webhook": "Εξερχόμενα webhooks", "ui.backup": "Τοπικά σημεία επαναφοράς",
        "ui.sync": "Κρυπτογραφημένος συγχρονισμός φακέλου", "ui.command": "Παλέτα εντολών",
    },
    "pl": {
        "status.tab": "Karta {name}", "status.update": "Aktualizacja {version} jest dostępna",
        "ui.close": "Zamknij", "ui.save": "Zapisz", "ui.cancel": "Anuluj", "ui.loading": "Ładowanie…",
        "ui.search": "Szukaj", "ui.noMatches": "Brak wyników.", "ui.more": "Pokaż więcej", "ui.less": "Pokaż mniej",
        "ui.settingsSearch": "Szukaj ustawień", "ui.resetTab": "Resetuj tę kartę", "ui.calendar": "Dodaj kalendarz VCT",
        "ui.remind": "Przypomnij dzień wcześniej", "ui.streamer": "Tryb streamera", "ui.sessions": "Strażnik sesji",
        "ui.break": "Zrób przerwę", "ui.webhook": "Wychodzące webhooki", "ui.backup": "Lokalne punkty przywracania",
        "ui.sync": "Szyfrowana synchronizacja folderu", "ui.command": "Paleta poleceń",
    },
}
EXTRA["en-GB"] = dict(EXTRA["en-US"])

keys = [k for k in open(os.path.join(DATA, 'keys.txt'), encoding='utf-8').read().split('\n') if k]
# Runtime strings: text the scripts write after load (cards, empty states,
# toasts). Keys are the exact English sentence and are translated by the
# runtime pass in I18N, which looks whole text nodes up in the same table.
runtime = json.load(open(os.path.join(DATA, 'runtime.json'), encoding='utf-8'))
runtime_keys = [k for k in open(os.path.join(DATA, 'runtime-keys.txt'), encoding='utf-8').read().split('\n') if k]
assert set(runtime_keys) == set(runtime), 'runtime-keys.txt is out of date with runtime.json'
assert not (set(runtime_keys) & set(keys)), 'runtime key also listed in keys.txt'
for k in runtime_keys:
    for loc in SUPPORTED:
        if loc not in ('en-US', 'en-GB'):
            assert isinstance(runtime[k].get(loc), str) and runtime[k][loc], (loc, k)
semantic = [k for k in keys if k.startswith(('nav.', 'group.'))]
plain = [k for k in keys if k not in semantic]
assert set(semantic) == set('nav.' + k for k in NAV_KEYS) | set('group.' + k for k in GROUP_KEYS)

# English labels of the nav/group entries: a plain HTML string that matches one of
# them (for example the hero title "Live") takes that entry's translation so the
# sidebar and the page heading never disagree.
nav_by_label = {}
for k in semantic:
    nav_by_label.setdefault(NAV["en-US"][k], []).append(k)

for loc in SUPPORTED:
    extra_keys = [k for k in EXTRA["en-US"] if not k.startswith(('nav.', 'group.'))]
    for k in ('status.tab', 'status.update'):
        assert k in EXTRA[loc], (loc, k)
    for k in EXTRA["en-US"]:
        assert k in EXTRA[loc], (loc, k)
    for k in semantic:
        assert k in NAV[loc], (loc, k)

def js_str(value):
    return json.dumps(value, ensure_ascii=False)

def table_lines(mapping):
    return ',\n'.join('      %s: %s' % (js_str(k), js_str(mapping[k])) for k in mapping)

out = []
out.append("// i18n lives in one shared scope so the concatenated bundle can call")
out.append("// tr()/fmtDate()/fmtNumber() from any file. Locale choice also drives")
out.append("// Intl date, time, number, and percent formatting.")
out.append("//")
out.append("// Keys are either short ids (nav.live, group.play, status.tab, ui.close) or the")
out.append("// English text itself, as written on the element's data-i18n attribute in")
out.append("// index.html. The English tables map each of those strings to itself, so a")
out.append("// missing translation falls back to the English key. Runtime strings (text the")
out.append("// scripts write after load) use the same scheme and are translated by the")
out.append("// runtime pass in I18N (templates with numbers use patterns.json). Regenerate")
out.append("// this file with artifacts/i18n-build.py; translations live in")
out.append("// artifacts/i18n/*.json, runtime.json, patterns.json and logic.txt.")
out.append("const I18N = (() => {")
out.append("  const SUPPORTED = %s;" % json.dumps(SUPPORTED))
out.append('  const DEFAULT_LOCALE = "en-US";')
out.append("  const LANGUAGE_NAMES = { %s };" % ", ".join("%s: %s" % (js_str(k), js_str(v)) for k, v in LANGUAGE_NAMES.items()))
out.append("  const STRINGS = {")
for loc in SUPPORTED:
    merged = {}
    for k in semantic:
        merged[k] = NAV[loc][k]
    for k in EXTRA["en-US"]:
        merged[k] = EXTRA[loc][k]
    for k in runtime_keys:
        merged[k] = k if loc in ("en-US", "en-GB") else runtime[k][loc]
    for k in plain:
        if loc in ("en-US", "en-GB"):
            merged[k] = k
        else:
            tr = json.load(open(os.path.join(DATA, loc + '.json'), encoding='utf-8'))[k]
            # Keep page headings and sidebar labels in step (e.g. "Live", "Records").
            labels = nav_by_label.get(k)
            if labels:
                joined = k
                # A plain label only follows the nav entry when the English
                # label is unique; "Play" is both the tour button and the group.
                tr = NAV[loc][labels[0]]
            merged[k] = tr
    out.append("    %s: {" % js_str(loc))
    out.append(table_lines(merged))
    out.append("    },")
out.append("  };")
patterns = json.load(open(os.path.join(DATA, 'patterns.json'), encoding='utf-8'))
for row in patterns:
    re.compile(row['re'])
    for loc in SUPPORTED:
        if loc not in ('en-US', 'en-GB'):
            assert isinstance(row['tr'].get(loc), str) and row['tr'][loc], (loc, row['re'])
out.append("  const RUNTIME_PATTERNS = [")
for row in patterns:
    trs = ', '.join('%s: %s' % (js_str(loc), js_str(row['tr'][loc])) for loc in SUPPORTED if loc in row['tr'])
    out.append("    { re: %s, tr: { %s } }," % (js_str(row['re']), trs))
out.append("  ];")
out.append(open(os.path.join(DATA, 'logic.txt'), encoding='utf-8').read().rstrip('\n'))
open(OUT, 'w', encoding='utf-8').write('\n'.join(out) + '\n')
print('wrote', OUT, len('\n'.join(out)))
