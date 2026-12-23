using System;
using System.Collections.Generic;

namespace ShadowFist.Core
{
    [Serializable] public class SaveData { public string[] done, visited; public int mastery, hearts, altars, pot; public string cpRoom; public float cpX, cpY; }

    public partial class Sim
    {
        public SaveData Save()
        {
            return new SaveData { done = new List<string>(Done).ToArray(), visited = new List<string>(Visited).ToArray(), mastery = Mastery, hearts = Hearts, altars = Altars, pot = P.pot, cpRoom = CpRoom ?? "", cpX = (float)CpX, cpY = (float)CpY };
        }
        public void Load(SaveData s)
        {
            NewGame(); Done.UnionWith(s.done); Visited.UnionWith(s.visited); Mastery = s.mastery; Hearts = s.hearts; Altars = s.altars;
            if (!string.IsNullOrEmpty(s.cpRoom) && Rooms.ContainsKey(s.cpRoom)) { CpRoom = s.cpRoom; CpX = s.cpX; CpY = s.cpY; }
            Respawn();
        }
    }
}
