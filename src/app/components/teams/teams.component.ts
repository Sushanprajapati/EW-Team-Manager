import { Component, OnInit } from '@angular/core';
import {environment} from "../../../environments/environment";
import {GoogleDriveService} from "../../services/google-drive.service";
import {Router} from "@angular/router";

@Component({
  selector: 'app-teams',
  templateUrl: './teams.component.html',
  styleUrls: ['./teams.component.scss']
})
export class TeamsComponent implements OnInit {
  teams: any[][] = [];
  fileId: string = environment.fileId;
  players: any[] = [];
  isLoading: boolean = false;

  constructor(private googleDriveService: GoogleDriveService,
              private router: Router) { }

  ngOnInit(): void {
    this.isLoading = true;
    this.googleDriveService.loadFile(this.fileId).subscribe({
      next: (data: string) => {
        this.players = JSON.parse(data);
        this.teams = this.divideTeams(this.players);
        this.isLoading = false;
      },
      error : (err: any) => {
        this.router.navigate(['']);
      }
    });
  }

  goBack(): void {
    this.router.navigate(['players']);
  }

  reshuffleTeams(): void {
    window.location.reload();
  }

  getTeamHeaderClass(ind: number): string {
    switch (ind % 4) {
      case 0:
        return 'team-red';
      case 1:
        return 'team-green';
      case 2:
        return 'team-blue';
      case 3:
        return 'team-black';
      default:
        return '';
    }
  }

  getTeamName(ind: number): string {
    switch (ind % 4) {
      case 0:
        return 'Blue';
      case 1:
        return 'Red';
      case 2:
        return 'Black';
      case 3:
        return 'Green';
      default:
        return '';
    }
  }

  // Main method to divide players into balanced teams
  divideTeams(players: any[]): any[] {
    // Fetch available players
    const availablePlayers = players.filter((player: any) => player.available.toLowerCase() === 'yes');

    // Number of teams (2 if available players less than 28)
    const teamCount = availablePlayers.length < 28 ? 2 : 4;
    const teams: any[][] = Array.from({ length: teamCount }, () => []);

    // If there are not enough players, distribute them directly and return
    // handle edge case :: if players <= 13
    if (availablePlayers.length <= 13) {
      availablePlayers.forEach((player, index) => {
        teams[index % teamCount].push(player);
      });
      return teams;
    }

    // Group players by position
    const positionGroups = this.groupByPosition(availablePlayers);

    // Shuffle the position groups for randomness
    Object.values(positionGroups).forEach(group => this.shuffle(group));

    // Distribute players by position
    this.distributeByPosition(positionGroups, teams, teamCount);

    // Balance teams by total ratings
    this.balanceTeams(teams);

    // Sort players by position within each team
    teams.forEach(team => {
      team.sort((a: any, b: any) => a.position.localeCompare(b.position));
    });

    return teams;
  }

  // Helper method to group players by position
  private groupByPosition(players: any[]): { [key: string]: any[] } {
    return players.reduce((acc, player) => {
      if (!acc[player.position]) {
        acc[player.position] = [];
      }
      acc[player.position].push(player);
      return acc;
    }, {} as { [key: string]: any[] });
  }

  // Shuffle array (for randomness)
  private shuffle(array: any[]): void {
    for (let i = array.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [array[i], array[j]] = [array[j], array[i]]; // Swap elements
    }
  }

  // Distribute players across teams by position
  private distributeByPosition(positionGroups: { [key: string]: any[] }, teams: any[][], teamCount: number): void {
    for (const positionGroup of Object.values(positionGroups)) {
      // Sort players in the position group by rating (descending)
      positionGroup.sort((p1, p2) => p2.rating - p1.rating);

      // Distribute players round-robin across teams
      let teamIndex = 0;
      positionGroup.forEach(player => {
        teams[teamIndex].push(player);
        teamIndex = (teamIndex + 1) % teamCount;
      });
    }
  }

  // Balance teams by total ratings
  private balanceTeams(teams: any[][]): void {
    let balanced = false;
    while (!balanced) {
      // Sort teams by their total ratings (highest to lowest)
      teams.sort((team1, team2) => this.calculateTeamRating(team2) - this.calculateTeamRating(team1));

      // Check for imbalance
      const maxRating = this.calculateTeamRating(teams[0]);
      const minRating = this.calculateTeamRating(teams[teams.length - 1]);

      // If the difference is acceptable, stop balancing
      if (maxRating - minRating <= 4) {
        balanced = true;
        continue;
      }

      // Transfer the lowest-rated player from the strongest team to the weakest team
      const playerToMove = teams[0].pop()!;
      teams[teams.length - 1].push(playerToMove);

      // Re-sort the weakest team after adding the new player
      teams[teams.length - 1].sort((p1, p2) => p2.rating - p1.rating);
    }
  }

  // Helper method to calculate the total rating of a team
  private calculateTeamRating(team: any[]): number {
    return team.reduce((sum, player) => sum + player.rating, 0);
  }


}
