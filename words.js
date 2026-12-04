'use strict';

/* Nivåer och ord: bara data. Nya ord läggs till här, sedan körs tools/make_audio.py och tools/test.js.
   id    a–z och _, unikt, ändras aldrig (nyckel för ljudklipp och statistik)
   art   'el', 'la', 'los', 'las' eller '' (bara substantiv har artikel)
   es    spanska ordet utan artikel
   pic   emoji, { color }, { num } eller null (ordet kan inte visas som bild)
   grp   förväxlingsgrupp: två ord med samma grp kommer aldrig i samma fyrval */
const HOLA = {
  levels: [
    { id: 'hej', icon: '🐣', title: 'Hej!', sub: 'hola, gracias', c: 'c1' },
    { id: 'n10', icon: '🔢', title: 'Siffror', sub: '1 till 10', c: 'c2' },
    { id: 'farg', icon: '🎨', title: 'Färger', sub: 'rojo, azul', c: 'c3' },
    { id: 'djur', icon: '🐶', title: 'Djur', sub: 'el perro, el gato', c: 'c4' },
  ],
  words: [
    // 🐣 Hej!
    { id: 'hola', art: '', es: 'hola', sv: 'hej', pic: null, level: 'hej', grp: 'halsa' },
    { id: 'adios', art: '', es: 'adiós', sv: 'hej då', pic: null, level: 'hej' },
    { id: 'si', art: '', es: 'sí', sv: 'ja', pic: null, level: 'hej' },
    { id: 'no', art: '', es: 'no', sv: 'nej', pic: null, level: 'hej' },
    { id: 'gracias', art: '', es: 'gracias', sv: 'tack', pic: null, level: 'hej' },
    { id: 'por_favor', art: '', es: 'por favor', sv: 'snälla', pic: null, level: 'hej', grp: 'artig' },
    { id: 'de_nada', art: '', es: 'de nada', sv: 'varsågod', pic: null, level: 'hej', grp: 'artig' },
    { id: 'perdon', art: '', es: 'perdón', sv: 'förlåt', pic: null, level: 'hej' },
    { id: 'buenos_dias', art: '', es: 'buenos días', sv: 'god morgon', pic: null, level: 'hej' },
    { id: 'buenas_noches', art: '', es: 'buenas noches', sv: 'god natt', pic: null, level: 'hej' },
    { id: 'que_tal', art: '', es: '¿qué tal?', sv: 'hur är läget?', pic: null, level: 'hej', grp: 'halsa' },
    { id: 'muy_bien', art: '', es: 'muy bien', sv: 'mycket bra', pic: null, level: 'hej' },
    // 🔢 Siffror 1–10
    { id: 'uno', art: '', es: 'uno', sv: 'ett', pic: { num: 1 }, level: 'n10' },
    { id: 'dos', art: '', es: 'dos', sv: 'två', pic: { num: 2 }, level: 'n10' },
    { id: 'tres', art: '', es: 'tres', sv: 'tre', pic: { num: 3 }, level: 'n10' },
    { id: 'cuatro', art: '', es: 'cuatro', sv: 'fyra', pic: { num: 4 }, level: 'n10' },
    { id: 'cinco', art: '', es: 'cinco', sv: 'fem', pic: { num: 5 }, level: 'n10' },
    { id: 'seis', art: '', es: 'seis', sv: 'sex', pic: { num: 6 }, level: 'n10' },
    { id: 'siete', art: '', es: 'siete', sv: 'sju', pic: { num: 7 }, level: 'n10' },
    { id: 'ocho', art: '', es: 'ocho', sv: 'åtta', pic: { num: 8 }, level: 'n10' },
    { id: 'nueve', art: '', es: 'nueve', sv: 'nio', pic: { num: 9 }, level: 'n10' },
    { id: 'diez', art: '', es: 'diez', sv: 'tio', pic: { num: 10 }, level: 'n10' },
    // 🎨 Färger (grundform)
    { id: 'rojo', art: '', es: 'rojo', sv: 'röd', pic: { color: '#e53935' }, level: 'farg', grp: 'rodorange' },
    { id: 'azul', art: '', es: 'azul', sv: 'blå', pic: { color: '#1e66e5' }, level: 'farg' },
    { id: 'verde', art: '', es: 'verde', sv: 'grön', pic: { color: '#2fa84f' }, level: 'farg' },
    { id: 'amarillo', art: '', es: 'amarillo', sv: 'gul', pic: { color: '#ffdd1f' }, level: 'farg' },
    { id: 'naranja', art: '', es: 'naranja', sv: 'orange', pic: { color: '#ff8a1f' }, level: 'farg', grp: 'rodorange' },
    { id: 'morado', art: '', es: 'morado', sv: 'lila', pic: { color: '#8e3fd1' }, level: 'farg', grp: 'rosalila' },
    { id: 'rosa', art: '', es: 'rosa', sv: 'rosa', pic: { color: '#ff8fc0' }, level: 'farg', grp: 'rosalila' },
    { id: 'marron', art: '', es: 'marrón', sv: 'brun', pic: { color: '#7a4a26' }, level: 'farg' },
    { id: 'negro', art: '', es: 'negro', sv: 'svart', pic: { color: '#111111' }, level: 'farg' },
    { id: 'blanco', art: '', es: 'blanco', sv: 'vit', pic: { color: '#ffffff' }, level: 'farg', grp: 'gravit' },
    { id: 'gris', art: '', es: 'gris', sv: 'grå', pic: { color: '#9a9a9a' }, level: 'farg', grp: 'gravit' },
    // 🐶 Djur
    { id: 'perro', art: 'el', es: 'perro', sv: 'hund', pic: '🐶', level: 'djur' },
    { id: 'gato', art: 'el', es: 'gato', sv: 'katt', pic: '🐱', level: 'djur' },
    { id: 'caballo', art: 'el', es: 'caballo', sv: 'häst', pic: '🐴', level: 'djur' },
    { id: 'vaca', art: 'la', es: 'vaca', sv: 'ko', pic: '🐮', level: 'djur' },
    { id: 'cerdo', art: 'el', es: 'cerdo', sv: 'gris', pic: '🐷', level: 'djur' },
    { id: 'pato', art: 'el', es: 'pato', sv: 'anka', pic: '🦆', level: 'djur' },
    { id: 'pez', art: 'el', es: 'pez', sv: 'fisk', pic: '🐟', level: 'djur' },
    { id: 'leon', art: 'el', es: 'león', sv: 'lejon', pic: '🦁', level: 'djur' },
    { id: 'elefante', art: 'el', es: 'elefante', sv: 'elefant', pic: '🐘', level: 'djur' },
    { id: 'mono', art: 'el', es: 'mono', sv: 'apa', pic: '🐵', level: 'djur' },
    { id: 'conejo', art: 'el', es: 'conejo', sv: 'kanin', pic: '🐰', level: 'djur' },
    { id: 'rana', art: 'la', es: 'rana', sv: 'groda', pic: '🐸', level: 'djur' },
    { id: 'raton', art: 'el', es: 'ratón', sv: 'mus', pic: '🐭', level: 'djur' },
    { id: 'abeja', art: 'la', es: 'abeja', sv: 'bi', pic: '🐝', level: 'djur' },
  ],
};
if (typeof module !== 'undefined') module.exports = HOLA;
