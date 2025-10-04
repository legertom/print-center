const PERSONA_ALIASES = {
  teacher: 'teacher',
  teachers: 'teacher',
  staff: 'staff',
  district_admin: 'admin',
  system_admin: 'admin',
  admin: 'admin',
  counselor: 'staff',
};

function isRoleActive(value) {
  if (!value) return false;
  if (typeof value === 'boolean') return value;
  if (Array.isArray(value)) return value.length > 0;
  if (typeof value === 'object') return Object.keys(value).length > 0;
  return Boolean(value);
}

function derivePersonasFromCleverRoles(roles = {}) {
  const personas = new Set();

  Object.entries(roles).forEach(([roleKey, value]) => {
    const normalizedKey = roleKey.toLowerCase();
    if (!isRoleActive(value) || !PERSONA_ALIASES[normalizedKey]) {
      return;
    }

    const persona = PERSONA_ALIASES[normalizedKey];
    personas.add(persona);

    if (persona === 'admin') {
      personas.add('staff');
    }
  });

  return Array.from(personas);
}

module.exports = {
  derivePersonasFromCleverRoles,
};