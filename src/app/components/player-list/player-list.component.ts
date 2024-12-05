import {Component, ElementRef, HostListener, OnInit, ViewChild} from '@angular/core';
import {GoogleDriveService} from "../../services/google-drive.service";
import {environment} from "../../../environments/environment";
import {Router} from "@angular/router";
import {MessageService} from "primeng/api";
import {AbstractControl, FormBuilder, FormGroup, Validators} from "@angular/forms";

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
  showTimer: boolean = false;
  showAddPlayerModal: boolean = false;
  showAvailabilityModal: boolean = false;
  submitted: boolean = false;
  nextEvent: Date = new Date();

  positions: any[] =  ['Defender', 'Mid-Fielder', 'Forward'];

  addPlayerForm: FormGroup = new FormGroup({});

  constructor(private googleDriveService: GoogleDriveService,
              private router: Router,
              private toastService: MessageService,
              private formBuilder: FormBuilder) {
  }

  ngOnInit(): void {
    this.isLoading = true;
    this.buildForm();
    this.nextTuesdayEvent();
    this.googleDriveService.loadFile(this.fileId).subscribe({
      next: (data: string) => {
        this.players = JSON.parse(data);
        this.players.sort((a, b) => a.name.localeCompare(b.name)); // Sort players by name

        this.checkAndUpdateAvailability();

        this.filteredData = [...this.players];
        this.isLoading = false;
      },
      error: (err: any) => {
        this.router.navigate(['']);
      }
    });
    // Test Function
    // this.setNextEvent();

    this.calculateTimeRemaining();
    setInterval(() => this.calculateTimeRemaining(), 1000); // Update timer every second
  }

  get form(): { [key: string]: AbstractControl } {
    return this.addPlayerForm.controls;
  }

  buildForm() {
    this.addPlayerForm = this.formBuilder.group({
      name: [undefined],
      position: [''],
      rating: [5],
      addedBy: ['']
    })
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

  checkAndUpdateAvailability(): void {
    const now = new Date();
    const timeDifference = this.nextEvent.getTime() - now.getTime();
    const twentyFourHours = 24 * 60 * 60 * 1000; // 24 hours in milliseconds

    if (timeDifference > twentyFourHours) {
      this.players = this.players.map(player => ({
        ...player, available: 'no'}));
      const fileContent = JSON.stringify(this.players);
      // Save the updated data to Google Drive
      this.updateFile(fileContent);
    }
  }

  // Test
  // setNextEvent() {
  //   const now = new Date();
  //   this.nextEvent = new Date(now.getTime() + 10000); // 10 seconds from now
  // }

  calculateTimeRemaining() {
    const now = new Date();
    const timeDifference = this.nextEvent.getTime() - now.getTime();

    // const timeDifference = this.nextEvent.getTime() - now.getTime(); // testing

    const twentyFourHours = 24 * 60 * 60 * 1000; // 24 hours in milliseconds
    this.showTimer = timeDifference <= twentyFourHours ? true : false;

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
    this.isTimeExceeded = now > this.nextEvent;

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
  openModal(uniqueValue: string, player ?: any) {
    if (uniqueValue === 'playerAvailability'){
      this.selectedPlayer = player;
      this.showAvailabilityModal = true;
    } else {
      this.showAddPlayerModal = true;
    }
    this.showModal = true;

    // Remove any existing animation class
    const modalElement = document.querySelector('.modal');
    if (modalElement) {
      modalElement.classList.remove('zoom');
    }
  }

  // Closing the modal
  closeModal(uniqueValue: string, value ?: string, event ?: Event): void {
    if (event && (event.target as HTMLElement).classList.contains('modal')) {
      return; // Prevent closing modal by clicking on the backdrop
    }
    if (uniqueValue === 'playerAvailability' && (value === 'yes' || value === 'no')) {
      this.updateAvailability(value);
    }
    this.showAvailabilityModal = false;
    this.showAddPlayerModal = false;
    this.showModal = false;
    this.submitted = false;

    this.buildForm();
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
    this.updateFile(fileContent);
  }

  updateFile(fileContent: any) {
    this.googleDriveService.updateFile(this.fileId, fileContent).subscribe({
      next: () => {
        this.isLoading = false;
        this.closeModal('playerAvailability');
        this.toastService.add({severity: 'success', summary: 'Success', detail: 'Info. Updated Successfully', life: 0});
      },
      error: (err: any) => {
        console.error('Error saving file:', err);
        this.toastService.add({severity: 'error', summary: 'Error', detail: 'Failed to Update Info.'});
        this.isLoading = false;
      }
    });
  }

  goToTeam(): void {
    if (this.findTotalPlayers() < 10) {
      this.toastService.add({severity: 'error', summary: 'Sorry', detail: 'Atleast 10 players needed to form teams.'});
    } else {
      this.router.navigate(['/teams']);
    }
  }

  addPlayer(): void {
    this.submitted = true;
  }

}
