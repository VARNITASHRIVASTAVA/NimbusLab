// All official simulation parameters are here for easy viva changes.
module.exports = Object.freeze({
  HOST_COUNT: 4,
  PHYSICAL_CORES: 16,
  RAM_PER_HOST: 32,
  CPU_OVERCOMMIT: 1.5,
  CPU_RATE: 3,
  RAM_RATE: 0.5,
  DEFAULT_POLICY: 'Best-Fit',
  OS_IMAGES: ['Ubuntu 24.04 LTS', 'Debian 12', 'Windows Server 2022', 'Rocky Linux 9'],
  // Bonus: illustrative energy model, not actual electricity measurements.
  HOST_WATTS: 200,
  MAX_VMS: 1000,
  MAX_EVENTS: 15000,
  HISTORY_LIMIT: 120
});
