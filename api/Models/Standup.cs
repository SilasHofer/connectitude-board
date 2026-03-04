using System;
using System.Collections.Generic;
using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace Api.Models
{
    public class Standup
    {
        [Key]
        [DatabaseGenerated(DatabaseGeneratedOption.Identity)]
        public int Id { get; set; }
        public DateTime Date { get; set; }
        public string? Agenda { get; set; }
        public byte? Status { get; set; }
        public ICollection<LogEntry> LogEntries { get; set; } = new List<LogEntry>();
        public ICollection<UserDate> UserDates { get; set; } = new List<UserDate>();
    }
}
