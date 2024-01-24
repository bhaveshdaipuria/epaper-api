export function getStartAndEndOfDay(dateString) {
    function isLeapYear(year) {
      return (year % 4 === 0 && year % 100 !== 0) || (year % 400 === 0);
    }
  
    const dateObj = new Date(dateString);
    const startOfDay = new Date(dateObj);
     // Handle crossing month or year boundaries
    startOfDay.setUTCHours(0, 0, 0, 0); // Set the time to the start of the day (midnight in UTC)
  
    const endOfDay = new Date(startOfDay); // Create a copy of the start date
    // Handle crossing month or year boundaries and leap years
    if (startOfDay.getUTCMonth() === 11 && startOfDay.getUTCDate() === 31) {
      // If it's the last day of December, set the next date to January 1st of the next year
      endOfDay.setUTCFullYear(startOfDay.getUTCFullYear() + 1, 0, 1);
    } else if (startOfDay.getUTCMonth() === 1 && startOfDay.getUTCDate() === 29 && isLeapYear(startOfDay.getUTCFullYear())) {
      // If it's the last day of February in a leap year, set the next date to March 1st
      endOfDay.setUTCMonth(2, 1);
    } else if (startOfDay.getUTCDate() === new Date(startOfDay.getUTCFullYear(), startOfDay.getUTCMonth() + 1, 0).getUTCDate()) {
      // If it's the last day of the month, set the next date to the first day of the next month
      endOfDay.setUTCMonth(startOfDay.getUTCMonth() + 1, 1);
    } else {
      // Otherwise, set the next date to the next day
      endOfDay.setUTCDate(startOfDay.getUTCDate() + 1);
    }
  
    // Set the time to the end of the day (just before midnight on the next day in UTC)
    endOfDay.setUTCHours(0, 0, 0, 0);
  
    return { startOfDay, endOfDay };
  }