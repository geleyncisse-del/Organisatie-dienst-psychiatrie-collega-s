# Wachtrooster psychiatrie

Webapp om de wachten, aanwezigheden, verlof en congressen van de dienst psychiatrie bij te houden.

Live versie (gedeelde gegevens voor het hele team): https://claude.ai/artifact/VTkbPdnqTf2GxoeQQiGhfu

## Functies
- Maandrooster met wachtarts per dag, weekends en (Belgische) feestdagen
- Aanwezigheden per halve dag, verlof, congres, opleiding en ziekte
- Desiderata: dagen waarop een arts niet van wacht kan zijn
- Wachtpatroon per arts: volledige week, werkweek + weekend apart, korte blokken of losse dagen
- Automatische verdeling met eerlijke balans tussen weekdagen en weekend-/feestdagen (wachtfactor voor deeltijds)
- Wachtwissels aanvragen, aanvaarden en weigeren
- Team: welke artsen aan het wachtsysteem deelnemen

## Technisch
Eén bestand: `index.html` (HTML, CSS en JavaScript, geen build nodig).

De gedeelde opslag werkt alleen wanneer de pagina als Claude-artifact op claude.ai geopend wordt.
Buiten claude.ai (bv. lokaal of via GitHub Pages) draait de pagina in lokale modus:
alle gegevens blijven dan alleen in die ene browser bewaard.
