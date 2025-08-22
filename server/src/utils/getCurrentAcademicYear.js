const getCurrentAcademicYear = () => {
  const now = new Date();
  const month = now.getMonth(); // Jan = 0, May = 4
  const year = now.getFullYear();
  return (month >= 4 ? year : year - 1).toString();
};

module.exports = {
  getCurrentAcademicYear,
};
