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

  reshuffleTeams(): void {
    window.location.reload();
  }

  getTeamHeaderClass(ind: number): string {
    switch (ind % 4) {
      case 0:
        return 'team-blue';
      case 1:
        return 'team-red';
      case 2:
        return 'team-black';
      case 3:
        return 'team-green';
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

    // Group players by position
    const positionGroups = this.groupByPosition(availablePlayers);

    // Number of teams
    const teamCount = 4;
    const teams: any[][] = Array.from({ length: teamCount }, () => []);

    // Shuffle the position groups for randomness
    Object.values(positionGroups).forEach(group => this.shuffle(group));

    // Distribute players by position
    this.distributeByPosition(positionGroups, teams, teamCount);

    // Balance teams by total ratings
    this.balanceTeams(teams);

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
