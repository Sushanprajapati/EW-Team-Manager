import {Component, HostListener, OnInit} from '@angular/core';
import {environment} from "../../../environments/environment";
import {GoogleDriveService} from "../../services/google-drive.service";
import {ActivatedRoute, Router} from "@angular/router";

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
  showModal: boolean = false;
  nextEvent: Date = new Date();
  teamCount: number = 4;

  constructor(private googleDriveService: GoogleDriveService,
              private router: Router,
              private activatedRoute: ActivatedRoute) {
    this.nextTuesdayEvent();
  }

  ngOnInit(): void {
    this.activatedRoute.queryParams.subscribe(params => {
      this.teamCount = params['numberOfTeams'];
    });
    this.isLoading = true;
    this.loadPlayers();
  }

  nextTuesdayEvent() : void {
    const now = new Date();
    let nextTuesday = new Date();
    // Calculate days to next Tuesday
    const daysToTuesday = (2 + 7 - now.getDay()) % 7;
    nextTuesday.setDate(now.getDate() + daysToTuesday);
    // Set the time to 7:00 PM
    nextTuesday.setHours(19, 0, 0, 0);
    // If it's already past 7:00 PM on Tuesday, move to the next Tuesday
    if (now > nextTuesday) {
      nextTuesday.setDate(nextTuesday.getDate() + 7);
    }
    this.nextEvent = nextTuesday;
  }

  loadPlayers() {
    const now = new Date();
    const timeDifference = this.nextEvent.getTime() - now.getTime();
    const twentyFourHours = 24 * 60 * 60 * 1000; // 24 hours in milliseconds

    if (timeDifference > twentyFourHours) {
      this.loadPlayersFromLocalStorage();
    } else {
      this.loadPlayersFromGoogleDrive();
    }
  }

  loadPlayersFromLocalStorage(): void {
    const localStorageData = localStorage.getItem('players');
    const localStorageTimestamp = localStorage.getItem('players_timestamp');
    const twentyMinutes = 20 * 60 * 1000; // 20 minutes in ms
    const now = new Date().getTime();

    if (localStorageData && localStorageTimestamp &&
      now - parseInt(localStorageTimestamp) < twentyMinutes) {
      this.players = JSON.parse(localStorageData);
    }
    this.teams = this.divideTeams(this.players);
    this.isLoading = false;
  }

  loadPlayersFromGoogleDrive(): void {
    this.googleDriveService.loadFile(this.fileId).subscribe({
      next: (data: string) => {
        this.players = JSON.parse(data);
        this.teams = this.divideTeams(this.players);
        this.isLoading = false;
      },
      error: (err: any) => {
        this.router.navigate(['']);
      }
    });
  }

  goBack(): void {
    this.router.navigate(['players']);
  }

  reshuffleTeams(): void {
    this.isLoading = true;
    this.loadPlayers();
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

    // Number of teams (2 if available players less than 28)
    const teamCount = this.teamCount;
    const teams: any[][] = Array.from({length: teamCount}, () => []);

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
    let playerIndex = 0;
    let teamIndex = 0;
    let totalPlayers = Object.values(positionGroups).reduce((sum, group) => sum + group.length, 0);
    const maxTeamSize = Math.ceil(totalPlayers / teamCount);

    while (playerIndex < totalPlayers) {
      for (const positionGroup of Object.values(positionGroups)) {
        positionGroup.forEach(player => {
          if (teams[teamIndex].length < maxTeamSize) {
            teams[teamIndex].push(player);
            playerIndex++;
            if (playerIndex >= totalPlayers) return; // Break if all players are distributed
          }
          teamIndex = (teamIndex + 1) % teamCount;
        });
      }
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

      const strongestTeam = teams[0];
      const weakestTeam = teams[teams.length - 1];
      let playerToMoveFromStrong = null;
      let playerToMoveFromWeak = null;
      let bestRatingDifference = maxRating - minRating;
      for (const playerFromStrong of strongestTeam) {
        for (const playerFromWeak of weakestTeam) {
          const newStrongTeamRating = maxRating - playerFromStrong.rating + playerFromWeak.rating;
          const newWeakTeamRating = minRating - playerFromWeak.rating + playerFromStrong.rating;
          const newDifference = Math.abs(newStrongTeamRating - newWeakTeamRating);
          if (newDifference < bestRatingDifference) {
            bestRatingDifference = newDifference;
            playerToMoveFromStrong = playerFromStrong;
            playerToMoveFromWeak = playerFromWeak;
          }
        }
      }

      // Perform the best swap found
      if (playerToMoveFromStrong && playerToMoveFromWeak) {
        // Swap the players
        strongestTeam.splice(strongestTeam.indexOf(playerToMoveFromStrong), 1, playerToMoveFromWeak);
        weakestTeam.splice(weakestTeam.indexOf(playerToMoveFromWeak), 1, playerToMoveFromStrong);
      } else {
        // If no swap is beneficial, move the lowest-rated player from the strongest to the weakest team
        const playerToMove = this.findLowestRatedPlayer(strongestTeam);
        strongestTeam.splice(strongestTeam.indexOf(playerToMove), 1);
        weakestTeam.push(playerToMove);
        // Re-sort the weakest team after adding the new player
        weakestTeam.sort((p1, p2) => p2.rating - p1.rating);
      }
    }
  }

  // Helper method to calculate the total rating of a team
  private calculateTeamRating(team: any[]): number {
    return team.reduce((sum, player) => sum + player.rating, 0);
  }

  // Helper method to find the lowest-rated player in a team
  private findLowestRatedPlayer(team: any[]): any {
    return team.reduce((lowest, player) => player.rating < lowest.rating ? player : lowest);
  }

  // Open the modal
  openModal() {
    this.showModal = true;

    // Remove any existing animation class
    const modalElement = document.querySelector('.modal');
    if (modalElement) {
      modalElement.classList.remove('zoom');
    }
  }

  // Closing the modal
  closeModal(value?: string, event?: Event): void {
    if (event && (event.target as HTMLElement).classList.contains('modal')) {
      return; // Prevent closing modal by clicking on the backdrop
    }
    this.showModal = false;
  }

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent) {
    if (this.showModal) {
      const modalElement = document.querySelector('.modal');
      if (modalElement && !modalElement.contains(event.target as Node)) {
        // Trigger zoom animation
        modalElement.classList.add('zoom');

        // Remove the animation class after it completes
        setTimeout(() => {
          modalElement.classList.remove('zoom');
        }, 300); // Match animation duration in CSS
      }
    }
  }

  async copyToClipboard(): Promise<void> {
    try {
      const text = this.generateTeamsText();
      await navigator.clipboard.writeText(text);
      alert('Copied to clipboard!');
    } catch (err) {
      console.error('Failed to copy text: ', err);
    }
  }

  generateTeamsText(): string {
    let text = '';
    this.teams.forEach((team, index) => {
      text += `Team ${this.getTeamName(index)}\n`;
      team.forEach((player, index) => {
        text += `${index + 1}. ${player.name}\n`;
      });
      text += '\n';
    });
    return text;
  }


}
