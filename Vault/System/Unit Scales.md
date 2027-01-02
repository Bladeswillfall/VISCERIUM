---
scales:
  scale:
    label: "Physical scale"
    term: "Physical scale"
    definition: "Approximate physical size of one entity. Categories are ordinal, not fixed dimensions."
    groups:
      - id: "unit-scale-tiny"
        term: "Physical scale: Tiny"
        definition: "Much smaller than a person; an insect-sized or similarly minute entity."
        levels:
          - {"value":"tiny","label":"Tiny"}
      - id: "unit-scale-small"
        term: "Physical scale: Small"
        definition: "Smaller than an adult human; a small animal or comparable object."
        levels:
          - {"value":"small","label":"Small"}
      - id: "unit-scale-human"
        term: "Physical scale: Human"
        definition: "Approximately the size of an adult human. This says nothing about strength or reach."
        levels:
          - {"value":"human","label":"Human"}
      - id: "unit-scale-large"
        term: "Physical scale: Large"
        definition: "Noticeably larger than a human, but not on the scale of a massive construct."
        levels:
          - {"value":"large","label":"Large"}
      - id: "unit-scale-huge"
        term: "Physical scale: Huge"
        definition: "Many times the bulk of a human; a massive entity."
        levels:
          - {"value":"huge","label":"Huge"}
      - id: "unit-scale-colossal"
        term: "Physical scale: Colossal"
        definition: "An exceptionally large entity, well beyond the huge category."
        levels:
          - {"value":"colossal","label":"Colossal"}
  formation:
    label: "Formation scale"
    term: "Formation scale"
    definition: "The organisational size of a group rated together. Exact composition belongs to its profile."
    groups:
      - id: "unit-formation-element"
        term: "Formation scale: Element"
        definition: "One tactical element, such as a squad, weapon team or comparable group."
        levels:
          - {"value":"element","label":"Element"}
      - id: "unit-formation-formation"
        term: "Formation scale: Formation"
        definition: "Several elements acting together; platoon or company scale, or equivalent."
        levels:
          - {"value":"formation","label":"Formation"}
      - id: "unit-formation-major-formation"
        term: "Formation scale: Major formation"
        definition: "Battalion, regiment or task-group scale, or equivalent."
        levels:
          - {"value":"major-formation","label":"Major Formation"}
      - id: "unit-formation-operational-force"
        term: "Formation scale: Operational force"
        definition: "Brigade, division or fleet-group scale, or equivalent."
        levels:
          - {"value":"operational-force","label":"Operational Force"}
      - id: "unit-formation-strategic-force"
        term: "Formation scale: Strategic force"
        definition: "Army, fleet or host scale, or equivalent."
        levels:
          - {"value":"strategic-force","label":"Strategic Force"}
  threat:
    label: "Threat"
    term: "Threat rating"
    definition: "The response required by the entity or formation represented by the profile. Not a creature level or a prediction of every encounter."
    groups:
      - id: "unit-threat-0"
        definition: "No meaningful inherent combat threat."
        levels:
          - {"value":0,"label":"Noncombatant","color":"#6f747c","numeral":"0"}
      - id: "unit-threat-1"
        definition: "Ordinary combat-scale danger, comparable to a trained human or dangerous predator."
        levels:
          - {"value":1,"label":"Minor","color":"#727b62","numeral":"1"}
      - id: "unit-threat-2"
        definition: "Serious individual threat; prepared opposition can prevail at substantial risk."
        levels:
          - {"value":2,"label":"Dangerous","color":"#9d8b48","numeral":"2"}
      - id: "unit-threat-3"
        definition: "Beyond normal human parity; coordinated or exceptional opposition may be required."
        levels:
          - {"value":3,"label":"Severe","color":"#c99b3f","numeral":"3"}
      - id: "unit-threat-4"
        definition: "Severe danger even to prepared opposition; a coordinated response or exceptional combatants are generally required."
        levels:
          - {"value":4,"label":"Severe","color":"#db7928","numeral":"4"}
      - id: "unit-threat-5"
        definition: "A specialist or organised response is expected."
        levels:
          - {"value":5,"label":"Apex","color":"#d84a32","numeral":"5"}
      - id: "unit-threat-6"
        definition: "An apex threat requiring a substantial specialist or organised response."
        levels:
          - {"value":6,"label":"Apex","color":"#c8322d","numeral":"6"}
      - id: "unit-threat-7"
        definition: "A dedicated hunting force, heavy assets or exceptional individuals may be required."
        levels:
          - {"value":7,"label":"Extreme","color":"#ad2029","numeral":"7"}
      - id: "unit-threat-8"
        definition: "An extreme threat requiring a deliberate operation with substantial dedicated resources."
        levels:
          - {"value":8,"label":"Extreme","color":"#861823","numeral":"8"}
      - id: "unit-threat-9"
        definition: "Threat reaches formations, settlements or regional security."
        levels:
          - {"value":9,"label":"Catastrophic","color":"#63131d","numeral":"9"}
      - id: "unit-threat-10"
        definition: "Survival, containment or evacuation takes priority over conventional engagement."
        levels:
          - {"value":10,"label":"Existential","color":"#3f0b15","numeral":"10"}
  protection:
    label: "Protection"
    term: "Protection rating"
    definition: "Relative resistance to harm in the profile's era and context. It is not a measure of health or invulnerability."
    groups:
      - id: "unit-protection-none"
        term: "Protection 0: None"
        definition: "No meaningful inherent protection or protective equipment."
        levels:
          - {"value":"none","label":"None","numeral":"0"}
      - id: "unit-protection-light"
        term: "Protection 1: Light"
        definition: "Limited protection against harm. Vulnerable to ordinary threats appropriate to its era."
        levels:
          - {"value":"light","label":"Light","numeral":"1"}
      - id: "unit-protection-standard"
        term: "Protection 2: Standard"
        definition: "Ordinary protection for a combat-capable entity or formation in its context."
        levels:
          - {"value":"standard","label":"Standard","numeral":"2"}
      - id: "unit-protection-heavy"
        term: "Protection 3: Heavy"
        definition: "Substantial resistance to ordinary harm; stronger or more specialised means may be required."
        levels:
          - {"value":"heavy","label":"Heavy","numeral":"3"}
      - id: "unit-protection-fortified"
        term: "Protection 4: Fortified"
        definition: "Exceptional protection intended to withstand sustained or specialised opposition."
        levels:
          - {"value":"fortified","label":"Fortified","numeral":"4"}
  mobility:
    label: "Mobility"
    term: "Mobility rating"
    definition: "Relative ability to move and reposition in the profile's usual environment. It does not specify a speed."
    groups:
      - id: "unit-mobility-static"
        term: "Mobility 0: Static"
        definition: "Unable to relocate under its own power in its usual form."
        levels:
          - {"value":"static","label":"Static","numeral":"0"}
      - id: "unit-mobility-limited"
        term: "Mobility 1: Limited"
        definition: "Restricted movement or repositioning compared with ordinary peers."
        levels:
          - {"value":"limited","label":"Limited","numeral":"1"}
      - id: "unit-mobility-standard"
        term: "Mobility 2: Standard"
        definition: "Typical movement and repositioning for the entity's scale and context."
        levels:
          - {"value":"standard","label":"Standard","numeral":"2"}
      - id: "unit-mobility-high"
        term: "Mobility 3: High"
        definition: "Notably capable of rapid movement or repositioning in its usual environment."
        levels:
          - {"value":"high","label":"High","numeral":"3"}
      - id: "unit-mobility-extreme"
        term: "Mobility 4: Extreme"
        definition: "Exceptional ability to move or reposition compared with ordinary peers."
        levels:
          - {"value":"extreme","label":"Extreme","numeral":"4"}
  pentadic:
    "1": "M12 2V22 M12 12H19"
    "2": "M12 2V22 M12 10H19 M12 14H19"
    "3": "M12 2V22 M12 8H19 M12 12H19 M12 16H19"
    "4": "M12 2V22 M12 6H19 M12 10H19 M12 14H19 M12 18H19"
    "5": "M12 2V22 M12 9C21 9 21 15 12 15"
    "6": "M12 2V22 M12 6H19 M12 9C21 9 21 15 12 15"
    "7": "M12 2V22 M12 6H19 M12 9C21 9 21 15 12 15 M12 18H19"
    "8": "M12 2V22 M12 5H19 M12 8H19 M12 10C21 10 21 16 12 16 M12 19H19"
    "9": "M12 2V22 M12 4.5H19 M12 7.5H19 M12 10C21 10 21 14 12 14 M12 16.5H19 M12 19.5H19"
    "10": "M12 2V22 M6 2H18"
    "11": "M12 2V22 M6 2H18 M12 12H19"
    "12": "M12 2V22 M6 2H18 M12 10H19 M12 14H19"
    "13": "M12 2V22 M6 2H18 M12 8H19 M12 12H19 M12 16H19"
    "14": "M12 2V22 M6 2H18 M12 6H19 M12 10H19 M12 14H19 M12 18H19"
    "15": "M12 2V22 M6 2H18 M12 9C21 9 21 15 12 15"
    "16": "M12 2V22 M6 2H18 M12 6H19 M12 9C21 9 21 15 12 15"
    "17": "M12 2V22 M6 2H18 M12 6H19 M12 9C21 9 21 15 12 15 M12 18H19"
    "18": "M12 2V22 M6 2H18 M12 5H19 M12 8H19 M12 10C21 10 21 16 12 16 M12 19H19"
    "19": "M12 2V22 M6 2H18 M12 4.5H19 M12 7.5H19 M12 10C21 10 21 14 12 14 M12 16.5H19 M12 19.5H19"
    "20": "M12 2V22 M6 2H18 M6 22H18"
    "21": "M12 2V22 M6 2H18 M6 22H18 M12 12H19"
    "22": "M12 2V22 M6 2H18 M6 22H18 M12 10H19 M12 14H19"
    "23": "M12 2V22 M6 2H18 M6 22H18 M12 8H19 M12 12H19 M12 16H19"
    "24": "M12 2V22 M6 2H18 M6 22H18 M12 6H19 M12 10H19 M12 14H19 M12 18H19"
    "25": "M12 2V22 M6 2H18 M6 22H18 M12 9C21 9 21 15 12 15"
    "26": "M12 2V22 M6 2H18 M6 22H18 M12 6H19 M12 9C21 9 21 15 12 15"
    "27": "M12 2V22 M6 2H18 M6 22H18 M12 6H19 M12 9C21 9 21 15 12 15 M12 18H19"
    "28": "M12 2V22 M6 2H18 M6 22H18 M12 5H19 M12 8H19 M12 10C21 10 21 16 12 16 M12 19H19"
    "29": "M12 2V22 M6 2H18 M6 22H18 M12 4.5H19 M12 7.5H19 M12 10C21 10 21 14 12 14 M12 16.5H19 M12 19.5H19"
    "30": "M12 2V22 M6 2H18 M6 22H18 M5 12H12"
    "31": "M12 2V22 M6 2H18 M6 22H18 M5 12H12 M12 12H19"
    "32": "M12 2V22 M6 2H18 M6 22H18 M5 12H12 M12 10H19 M12 14H19"
    "33": "M12 2V22 M6 2H18 M6 22H18 M5 12H12 M12 8H19 M12 12H19 M12 16H19"
    "34": "M12 2V22 M6 2H18 M6 22H18 M5 12H12 M12 6H19 M12 10H19 M12 14H19 M12 18H19"
    "35": "M12 2V22 M6 2H18 M6 22H18 M5 12H12 M12 9C21 9 21 15 12 15"
    "36": "M12 2V22 M6 2H18 M6 22H18 M5 12H12 M12 6H19 M12 9C21 9 21 15 12 15"
    "37": "M12 2V22 M6 2H18 M6 22H18 M5 12H12 M12 6H19 M12 9C21 9 21 15 12 15 M12 18H19"
    "38": "M12 2V22 M6 2H18 M6 22H18 M5 12H12 M12 5H19 M12 8H19 M12 10C21 10 21 16 12 16 M12 19H19"
    "39": "M12 2V22 M6 2H18 M6 22H18 M5 12H12 M12 4.5H19 M12 7.5H19 M12 10C21 10 21 14 12 14 M12 16.5H19 M12 19.5H19"
    "40": "M12 2V22 M6 2H18 M6 22H18 M5 14H12 M5 17H12 M5 20H12"
    "41": "M12 2V22 M6 2H18 M6 22H18 M5 14H12 M5 17H12 M5 20H12 M12 12H19"
    "42": "M12 2V22 M6 2H18 M6 22H18 M5 14H12 M5 17H12 M5 20H12 M12 10H19 M12 14H19"
    "43": "M12 2V22 M6 2H18 M6 22H18 M5 14H12 M5 17H12 M5 20H12 M12 8H19 M12 12H19 M12 16H19"
    "44": "M12 2V22 M6 2H18 M6 22H18 M5 14H12 M5 17H12 M5 20H12 M12 6H19 M12 10H19 M12 14H19 M12 18H19"
    "45": "M12 2V22 M6 2H18 M6 22H18 M5 14H12 M5 17H12 M5 20H12 M12 9C21 9 21 15 12 15"
    "46": "M12 2V22 M6 2H18 M6 22H18 M5 14H12 M5 17H12 M5 20H12 M12 6H19 M12 9C21 9 21 15 12 15"
    "47": "M12 2V22 M6 2H18 M6 22H18 M5 14H12 M5 17H12 M5 20H12 M12 6H19 M12 9C21 9 21 15 12 15 M12 18H19"
    "48": "M12 2V22 M6 2H18 M6 22H18 M5 14H12 M5 17H12 M5 20H12 M12 5H19 M12 8H19 M12 10C21 10 21 16 12 16 M12 19H19"
    "49": "M12 2V22 M6 2H18 M6 22H18 M5 14H12 M5 17H12 M5 20H12 M12 4.5H19 M12 7.5H19 M12 10C21 10 21 14 12 14 M12 16.5H19 M12 19.5H19"
    "50": "M12 2V22 M6 2H18 M6 22H18 M12 9C3 9 3 15 12 15"
---

# Unit scales

Edit this note in Source mode. Each scale's ordered groups contain the glossary definition and one or more levels. The order sets the ruler order.

- Add a level to a group, or add a group with a unique glossary ID, term and definition.
- Keep existing value keys and glossary IDs stable. Unit notes store these values, not ruler positions.
- Threat values are non-negative integers. Give each its own glossary group, definition, severity label, decimal numeral (quoted string) and hex colour. The glossary title is generated from the numeral and severity label. In a unit note, enter `threat_rating: 1`, not `I`. Use the existing named keys for protection and mobility (for example, `light` and `standard`). Protection and mobility levels have a label and decimal numeral (quoted string). The shared `pentadic` table supplies SVG strokes for ratings 1–50. Zero, unknown and ratings without a defined glyph use plain text. Add new glyphs here if needed; no renderer changes are required.
- Unknown values are not zero. They show no selected marker.

Both vaults share this note through the Workshop System link. Obsidian reads the note when rendering a Base; reload the Base if an external edit has not been detected. The website reads it on the next build. Do not repeat the definitions in [[Glossary]].


## Threat calibration benchmarks

Use these examples when assigning Threat to a creature or formation. The scale measures the response required in the subject's era.

The familiar fantasy creatures are approximate comparisons, not VISCERIUM canon or official game ratings. Their abilities vary between settings and systems.

| Threat | Response benchmark | Familiar comparison |
| --- | --- | --- |
| 0 · Noncombatant | No meaningful inherent combat threat. Exposure or other indirect hazards may remain. | Ordinary civilian, domestic sheep |
| I · Minor | Ordinary combat-scale danger. A competent person with suitable equipment may prevail. | Goblin, wolf, ordinary soldier |
| II · Dangerous | A prepared or trained combatant can prevail at substantial risk. | Ghoul, dire wolf, experienced knight |
| III · Severe | Beyond normal human parity. Coordinated or exceptional opposition may be necessary. | Ogre, formidable werewolf |
| IV · Severe | Serious danger even to prepared opposition. A coordinated or exceptional response is generally required. | Troll, vampire spawn, dangerous minotaur |
| V–VI · Apex | Specialist or substantial organised response. | Hydra, powerful vampire, lesser dragon |
| VII–VIII · Extreme | Dedicated hunting force, heavy assets or exceptional individuals. Higher ratings can require a deliberate operation. | Adult dragon, greater demon |
| IX · Catastrophic | Threat to formations, settlements or regional security. | Ancient dragon threatening a region |
| X · Existential | Survival, containment or evacuation takes priority over conventional combat. | Entity threatening civilisation or the world |

### Individual and group ratings

Rate the subject represented by the profile. A profile with `profile_scope: entity` rates one entity. A profile with `profile_scope: unit` rates the formation as a whole.

The Upyr provides a CITADEL calibration example.

| Subject | Illustrative response | Threat |
| --- | --- | --- |
| Whelp | Competent farmer with a pitchfork and makeshift shield, at risk | I |
| Adult Upyr | Prepared knight or experienced hunter, at risk | II |
| Redbelly | Same individual response, with an additional contamination hazard | II |
| 2–4 adults | Serious danger to a lone knight. Coordinated hunters are preferable. | III |
| 5 or more adults | Organised armed response may be necessary. Unprepared villagers may be overwhelmed. | IV |
| Established colony | Specialist or larger organised response, depending on its composition and extent | V or higher |

The group examples are encounter guidance. They do not change the ratings of individual members.

Assess numbers, equipment, terrain, surprise, coordination, intrinsic abilities and contamination when evaluating an encounter. Do not add or multiply individual Threat ratings to calculate a group rating. A low-rated creature can still kill an unprepared character.

### TTRPG conversion

Use goblins, wolves and ghouls as low-tier fantasy benchmarks. Powerful vampires and dragons provide higher-tier comparisons. Preserve the subject's actual fictional capabilities and limitations.

Use the target game's rules to assign its statistics and build encounters. D&D Challenge Rating, Pathfinder creature level, Hit Dice, Shadowdark monster level, MÖRK BORG HP, and Dragonbane or Forbidden Lands monster rules measure different things. There is no direct numerical conversion from Threat.

Keep system-specific statistics in conversion products. Use Threat and qualitative encounter guidance in the shared profile and Storyteller View. Test the conversion against the expected party and its resources before adopting a numerical stat block.
