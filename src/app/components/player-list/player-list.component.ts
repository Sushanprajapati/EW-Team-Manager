import {Component, ElementRef, HostListener, OnInit, ViewChild} from '@angular/core';
import {GoogleDriveService} from "../../services/google-drive.service";
import {environment} from "../../../environments/environment";
import {Router} from "@angular/router";
import {MessageService} from "primeng/api";

@Component({
  selector: 'app-player-list',
  templateUrl: './player-list.component.html',
  styleUrls: ['./player-list.component.scss'],
  providers: [MessageService]
})
export class PlayerListComponent implements OnInit {
  @ViewChild('modal', {static: false}) modal!: ElementRef;

  fileId: string = environment.fileId;
  players: any[] = [];
  filteredData: any[] = [];
  searchValue: string = '';
  isLoading: boolean = false;
  showModal: boolean = false;
  selectedPlayer: any = null;
  timeRemaining: string = '';
  isTimeExceeded: boolean = false;
  nextEvent: Date = new Date();

  constructor(private googleDriveService: GoogleDriveService,
              private router: Router,
              private toastService: MessageService) {
  }

  ngOnInit(): void {
    this.isLoading = true;
    this.googleDriveService.loadFile(this.fileId).subscribe({
      next: (data: string) => {
        this.players = JSON.parse(data);
        this.filteredData = [...this.players];
        this.isLoading = false;
      },
      error: (err: any) => {
        this.router.navigate(['']);
      }
    });
    this.setNextEvent();
    this.calculateTimeRemaining();
    setInterval(() => this.calculateTimeRemaining(), 1000); // Update timer every second
  }

  setNextEvent() {
    const now = new Date();
    this.nextEvent = new Date(now.getTime() + 10000); // 10 seconds from now
  }

  calculateTimeRemaining() {
    const now = new Date();
    let nextTuesday = new Date();
    // Calculate days to next Tuesday
    const daysToTuesday = (2 + 7 - now.getDay()) % 7; nextTuesday.setDate(now.getDate() + daysToTuesday);
    // Set the time to 7:00 PM
    nextTuesday.setHours(19, 0, 0, 0);
    // If it's already past 7:00 PM on Tuesday, move to the next Tuesday
    if (now > nextTuesday) {
      nextTuesday.setDate(nextTuesday.getDate() + 7);
    }
    const timeDifference = nextTuesday.getTime() - now.getTime();

    // const timeDifference = this.nextEvent.getTime() - now.getTime(); // testing

    if (timeDifference <= 0) {
      this.timeRemaining = '0h 0m 0s';
      this.isTimeExceeded = true;
      return;
    }

    const hours = Math.floor(timeDifference / (1000 * 60 * 60));
    const minutes = Math.floor((timeDifference % (1000 * 60 * 60)) / (1000 * 60));
    const seconds = Math.floor((timeDifference % (1000 * 60)) / 1000);
    this.timeRemaining = `${hours}h ${minutes}m ${seconds}s`;

    // Check if time has exceeded
    this.isTimeExceeded = now > nextTuesday;

    // this.isTimeExceeded = timeDifference <= 0; // testing
  }

  filterData(): void {
    this.filteredData = this.players.filter((player) =>
      player.name.toLowerCase().includes(this.searchValue.toLowerCase())
    );
  }

  findTotalPlayers(): number {
    return this.players?.filter((val) => val?.available === 'yes').length;
  }

  signOut(): void {
    // Clear localStorage
    localStorage.removeItem('accessToken');
    localStorage.removeItem('tokenExpiryTime');

    // Reload the page to clear localStorage
    window.location.reload()
  }

  // Open the modal
  openModal(player: any) {
    this.selectedPlayer = player;
    this.showModal = true;

    // Remove any existing animation class
    const modalElement = document.querySelector('.modal');
    if (modalElement) {
      modalElement.classList.remove('zoom');
    }
  }

  // Closing the modal
  closeModal(value ?: string, event ?: Event): void {
    if (event && (event.target as HTMLElement).classList.contains('modal')) {
      return; // Prevent closing modal by clicking on the backdrop
    }
    if (value === 'yes' || value === 'no') {
      this.updateAvailability(value);
    }
    this.showModal = false;
    this.selectedPlayer = null;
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

  // Update the availability
  updateAvailability(availability: string): void {
    if (!this.selectedPlayer) return;

    this.isLoading = true;

    const parsedPlayersData = [...this.players];

    // Find the player in the existing data and update availability
    const playerIndex = parsedPlayersData?.findIndex((player: any) => player?.name === this.selectedPlayer?.name);
    if (playerIndex !== -1) {
      parsedPlayersData[playerIndex].available = availability;
    }

    // Save the updated data to Google Drive
    const fileContent = JSON.stringify(parsedPlayersData);
    this.googleDriveService.updateFile(this.fileId, fileContent).subscribe({
      next: () => {
        this.isLoading = false;
        this.closeModal();
        this.toastService.add({severity: 'success', summary: 'Success', detail: 'Info. Updated Successfully', life: 0});
      },
      error: (err: any) => {
        console.error('Error saving file:', err);
        this.toastService.add({severity: 'error', summary: 'Error', detail: 'Failed to Update Info.'});
        this.isLoading = false;
      }
    });
  }

}
