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
        term: "Threat 0: Noncombatant"
        definition: "No meaningful inherent combat threat."
        levels:
          - {"value":0,"label":"0","color":"#6f747c"}
      - id: "unit-threat-1"
        term: "Threat I: Minor"
        definition: "Ordinary combat-scale danger, comparable to a trained human or dangerous predator."
        levels:
          - {"value":1,"label":"I","color":"#727b62"}
      - id: "unit-threat-2"
        term: "Threat II: Dangerous"
        definition: "Serious individual threat; prepared opposition can prevail at substantial risk."
        levels:
          - {"value":2,"label":"II","color":"#9d8b48"}
      - id: "unit-threat-3-4"
        term: "Threat III–IV: Severe"
        definition: "Beyond normal human parity; coordinated or exceptional opposition is increasingly required."
        levels:
          - {"value":3,"label":"III","color":"#c99b3f"}
          - {"value":4,"label":"IV","color":"#db7928"}
      - id: "unit-threat-5-6"
        term: "Threat V–VI: Apex"
        definition: "A specialist or serious organised response is expected."
        levels:
          - {"value":5,"label":"V","color":"#d84a32"}
          - {"value":6,"label":"VI","color":"#c8322d"}
      - id: "unit-threat-7-8"
        term: "Threat VII–VIII: Extreme"
        definition: "A dedicated hunting force, heavy assets, exceptional individuals or a deliberate operation may be required."
        levels:
          - {"value":7,"label":"VII","color":"#ad2029"}
          - {"value":8,"label":"VIII","color":"#861823"}
      - id: "unit-threat-9"
        term: "Threat IX: Catastrophic"
        definition: "Threat reaches formations, settlements or regional security."
        levels:
          - {"value":9,"label":"IX","color":"#63131d"}
      - id: "unit-threat-10"
        term: "Threat X: Existential"
        definition: "Survival, containment or evacuation takes priority over conventional engagement."
        levels:
          - {"value":10,"label":"X","color":"#3f0b15"}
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
        term: "Protection I: Light"
        definition: "Limited protection against harm. Vulnerable to ordinary threats appropriate to its era."
        levels:
          - {"value":"light","label":"Light","numeral":"I"}
      - id: "unit-protection-standard"
        term: "Protection II: Standard"
        definition: "Ordinary protection for a combat-capable entity or formation in its context."
        levels:
          - {"value":"standard","label":"Standard","numeral":"II"}
      - id: "unit-protection-heavy"
        term: "Protection III: Heavy"
        definition: "Substantial resistance to ordinary harm; stronger or more specialised means may be required."
        levels:
          - {"value":"heavy","label":"Heavy","numeral":"III"}
      - id: "unit-protection-fortified"
        term: "Protection IV: Fortified"
        definition: "Exceptional protection intended to withstand sustained or specialised opposition."
        levels:
          - {"value":"fortified","label":"Fortified","numeral":"IV"}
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
        term: "Mobility I: Limited"
        definition: "Restricted movement or repositioning compared with ordinary peers."
        levels:
          - {"value":"limited","label":"Limited","numeral":"I"}
      - id: "unit-mobility-standard"
        term: "Mobility II: Standard"
        definition: "Typical movement and repositioning for the entity's scale and context."
        levels:
          - {"value":"standard","label":"Standard","numeral":"II"}
      - id: "unit-mobility-high"
        term: "Mobility III: High"
        definition: "Notably capable of rapid movement or repositioning in its usual environment."
        levels:
          - {"value":"high","label":"High","numeral":"III"}
      - id: "unit-mobility-extreme"
        term: "Mobility IV: Extreme"
        definition: "Exceptional ability to move or reposition compared with ordinary peers."
        levels:
          - {"value":"extreme","label":"Extreme","numeral":"IV"}
---

# Unit scales

Edit this note in Source mode. Each scale's ordered groups contain the glossary definition and one or more levels. The order sets the ruler order.

- Add a level to a group, or add a group with a unique glossary ID, term and definition.
- Keep existing value keys and glossary IDs stable. Unit notes store these values, not ruler positions.
- Threat values are non-negative integers. Give each a label and hex colour. Protection and mobility levels have a label and numeral.
- Unknown values are not zero. They show no selected marker.

Both vaults share this note through the Workshop System link. Obsidian reads the note when rendering a Base; reload the Base if an external edit has not been detected. The website reads it on the next build. Do not repeat the definitions in [[Glossary]].
