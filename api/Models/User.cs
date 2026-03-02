using System.Collections.Generic;

namespace Api.Models
{
    public class User
    {
        public string Name { get; set; } = null!;
        public ICollection<UserDate> UserDates { get; set; } = new List<UserDate>();
    }
}
