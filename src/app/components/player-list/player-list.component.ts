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
  extraPlayers: any[] = [];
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
  isEditExtraPlayer: boolean = false;
  nextEvent: Date = new Date();

  positions: any[] = ['Defender', 'Mid-Fielder', 'Forward'];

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
    this.calculateTimeRemaining();
    setInterval(() => this.calculateTimeRemaining(), 1000); // Update timer every second

    const now = new Date().getTime();
    const twentyFourHours = 24 * 60 * 60 * 1000; //24 hr in ms
    const timeDifference = this.nextEvent.getTime() - now;

    if (timeDifference > twentyFourHours) {
      this.loadDataFromLocalStorage();
    } else {
      this.loadDataFromGoogleDrive();
    }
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

  nextTuesdayEvent(): void {
    const now = new Date();
    let nextTuesday = new Date();
    // Calculate days to next Tuesday
    const daysToTuesday = (2 + 7 - now.getDay()) % 7;
    nextTuesday.setDate(now.getDate() + daysToTuesday);
    // Set the time to 8:00 PM
    nextTuesday.setHours(20, 0, 0, 0);
    // If it's already past 8:00 PM on Tuesday, move to the next Tuesday
    if (now > nextTuesday) {
      nextTuesday.setDate(nextTuesday.getDate() + 7);
    }
    this.nextEvent = nextTuesday;
  }

  loadDataFromLocalStorage(): void {
    const localStorageData = localStorage.getItem('players');
    const localStorageTimeStamp = localStorage.getItem('players_timestamp');
    const twentyMinutes = 20 * 60 * 1000; //20 mins in ms
    const now = new Date().getTime();

    if (localStorageData && localStorageTimeStamp &&
      (now - parseInt(localStorageTimeStamp) < twentyMinutes)) {
      this.players = JSON.parse(localStorageData);
      this.filteredData = this.players?.filter(player => player.addedBy === 'N/A');
      this.extraPlayers = this.players?.filter(player => player.addedBy != 'N/A');
      this.isLoading = false;
    } else {
      this.loadDataFromGoogleDrive();
    }
  }

  loadDataFromGoogleDrive(): void {
    this.googleDriveService.loadFile(this.fileId).subscribe({
      next: (data: string) => {
        this.players = JSON.parse(data).sort((a: any, b: any) => a.name.localeCompare(b.name));

        this.filteredData = this.players.filter(player => player.addedBy === 'N/A');
        this.extraPlayers = this.players.filter(player => player.addedBy != 'N/A');

        this.checkAndUpdateAvailability();
        this.isLoading = false;
      },
      error: (err: any) => {
        this.router.navigate(['']);
      }
    });
  }

  checkAndUpdateAvailability(): void {
    const now = new Date();
    const timeDifference = this.nextEvent.getTime() - now.getTime();
    const twentyFourHours = 24 * 60 * 60 * 1000; // 24 hours in milliseconds

    if (timeDifference > twentyFourHours) {
      this.players = this.players.filter(player => player.addedBy === 'N/A').map(player => ({
        ...player, available: 'no'
      }));
      this.saveChangesLocally();
    }
  }

  saveChangesLocally(): void {
    localStorage.setItem('players', JSON.stringify(this.players));
    localStorage.setItem('players_timestamp', new Date().getTime().toString());
    this.filteredData = this.players.filter(player => player.addedBy === 'N/A');
    this.extraPlayers = this.players.filter(player => player.addedBy != 'N/A');
  }

  calculateTimeRemaining() {
    const now = new Date();
    const timeDifference = this.nextEvent.getTime() - now.getTime();
    const twentyFourHours = 24 * 60 * 60 * 1000; // 24 hours in milliseconds
    this.showTimer = timeDifference <= twentyFourHours;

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
  }

  filterData(): void {
    this.filteredData = this.players.filter((player) =>
      player.name.toLowerCase().includes(this.searchValue.toLowerCase()) && player.addedBy === 'N/A');
    this.extraPlayers = this.players.filter((player) =>
      player.name.toLowerCase().includes(this.searchValue.toLowerCase()) && player.addedBy != 'N/A');
  }

  findTotalPlayers(value: string): number {
    if (value === 'extra') {
      return this.extraPlayers?.length;
    } else if (value === 'member'){
      return this.filteredData?.filter((val) => val?.available === 'yes').length;
    } else {
      return this.players?.filter((val) => val?.available === 'yes').length;
    }
  }

  signOut(): void {
    // Clear localStorage
    localStorage.clear();
    // Reload the page to clear localStorage
    window.location.reload()
  }

  // Open the modal
  openModal(uniqueValue: string, player ?: any) {
    if (uniqueValue === 'playerAvailability') {
      this.selectedPlayer = player;
      this.showAvailabilityModal = true;
    } else {
      this.showAddPlayerModal = true;
      if (player) {
        this.selectedPlayer = player;
        this.isEditExtraPlayer = true;
        this.patchPlayerData(player);
      }
    }
    this.showModal = true;

    // Remove any existing animation class
    const modalElement = document.querySelector('.modal');
    if (modalElement) {
      modalElement.classList.remove('zoom');
    }
  }

  patchPlayerData(player: any) : void {
    this.addPlayerForm.get('name')?.patchValue(player?.name);
    this.addPlayerForm.get('position')?.patchValue(player?.position);
    this.addPlayerForm.get('rating')?.patchValue(player?.rating);
    this.addPlayerForm.get('addedBy')?.patchValue(player?.addedBy);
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
    this.isEditExtraPlayer = false;
    this.showModal = false;
    this.submitted = false;

    this.buildForm();
    this.selectedPlayer = null;
    this.searchValue = '';
    this.filterData();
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

    this.beforeSaving(parsedPlayersData, 'playerAvailability', 'updated');
  }

  addPlayer(): void {
    this.submitted = true;
    if (this.addPlayerForm.valid
      && this.form['position'].value != ''
      && this.form['addedBy'].value != '') {

      this.isLoading = true;

      let parsedPlayersData: any[] = [...this.players];

      const addedPlayerData = {
        "name": this.addPlayerForm?.get('name')?.value,
        "position": this.addPlayerForm?.get('position')?.value,
        "rating": this.addPlayerForm?.get('rating')?.value,
        "available": "yes",
        "addedBy": this.addPlayerForm?.get('addedBy')?.value,
        "dateAdded": new Date()
      }

      if (!this.isEditExtraPlayer) {
        // Check if player with the same name already exists
        const playerExists = parsedPlayersData.some(player =>
          player.name.toLowerCase() === addedPlayerData.name.toLowerCase());
        if (playerExists) {
          this.toastService.add({
            severity: 'error',
            summary: 'Oops',
            detail: 'Player with the same name already exists.'
          });
          this.isLoading = false;
          return;
        }

        parsedPlayersData.push(addedPlayerData);
      } else {
        // Edit the extra player's info
        const playerIndex = parsedPlayersData?.findIndex((player: any) => player?.name === this.selectedPlayer?.name);
        if (playerIndex !== -1) {
          parsedPlayersData[playerIndex].name = addedPlayerData?.name;
          parsedPlayersData[playerIndex].position = addedPlayerData?.position;
          parsedPlayersData[playerIndex].rating = addedPlayerData?.rating;
          parsedPlayersData[playerIndex].available = addedPlayerData?.available;
          parsedPlayersData[playerIndex].addedBy = addedPlayerData?.addedBy;
          parsedPlayersData[playerIndex].dateAdded = addedPlayerData?.dateAdded;
        }
      }

      this.beforeSaving(parsedPlayersData, 'addPlayer', this.isEditExtraPlayer ? 'updated' : 'added');
    } else {
      this.toastService.add({severity: 'error', summary: 'Error', detail: 'Please Fill in the Details Correctly.'});
    }
  }

  deleteExtraPlayer() : void {
    this.isLoading = true;
    let parsedPlayersData: any[] = [...this.players];

    // Get the index of player in playerlist
    const playerIndex = parsedPlayersData.findIndex(player =>
      player.name.toLowerCase() === this.addPlayerForm?.get('name')?.value?.toLowerCase());

    // Remove the player
    parsedPlayersData.splice(playerIndex,1);
    this.beforeSaving(parsedPlayersData, 'deletePlayer', 'deleted');
  }

  beforeSaving(parsedPlayersData: any, modalType: string, msg: string): void {
    const now = new Date();
    const timeDifference = this.nextEvent.getTime() - now.getTime();
    const twentyFourHours = 24 * 60 * 60 * 1000;
    if (timeDifference <= twentyFourHours) {
      this.saveToGoogleDrive(JSON.stringify(parsedPlayersData));
    } else {
      this.players = parsedPlayersData;
      this.filteredData = this.players.filter(player => player.addedBy === 'N/A');
      this.extraPlayers = this.players.filter(player => player.addedBy != 'N/A');
      this.saveChangesLocally();
      this.isLoading = false;
      this.toastService.add({ severity: 'success', summary: 'Success', detail: 'Player ' + msg + ' successfully.' });
    }
    this.closeModal(modalType);
  }

  saveToGoogleDrive(fileContent: any) {
    this.googleDriveService.updateFile(this.fileId, fileContent).subscribe({
      next: () => {
        this.isLoading = false;
        this.players = JSON.parse(fileContent);
        this.filteredData = this.players.filter(player => player.addedBy === 'N/A');
        this.extraPlayers = this.players.filter(player => player.addedBy != 'N/A');
        this.toastService.add({severity: 'success', summary: 'Success', detail: 'Info. Updated Successfully', life: 0});
      },
      error: (err: any) => {
        console.error('Error saving file:', err);
        this.toastService.add({severity: 'error', summary: 'Error', detail: 'Failed to Update Info.'});
        this.isLoading = false;
      }
    });
  }

  goToTeam(teamCount: number): void {
    if (this.findTotalPlayers('total') < 10) {
      this.toastService.add({severity: 'error', summary: 'Sorry', detail: 'Atleast 10 players needed to form teams.'});
    } else {
      this.router.navigate(['/teams'], {queryParams: {numberOfTeams: teamCount}});
    }
  }
}
