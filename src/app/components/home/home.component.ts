import { Component, OnInit } from '@angular/core';
import {environment} from "../../../environments/environment";
import {GoogleDriveService} from "../../services/google-drive.service";
import {Router} from "@angular/router";

@Component({
  selector: 'app-home',
  templateUrl: './home.component.html',
  styleUrls: ['./home.component.scss']
})
export class HomeComponent implements OnInit {
  fileId = environment.fileId; // Replace with your file ID from Google Drive
  fileContent: string | null = null;
  isLoading: boolean = false;
  currentYear = new Date();

  constructor(private googleDriveService: GoogleDriveService,
              private router: Router) {}

  ngOnInit(): void {}

  // Authenticate user
  authenticate(): void {
    this.isLoading = true;
    this.googleDriveService.authenticate().subscribe({
      next: () => {
        console.log('Authentication successful');
        this.isLoading = false;
        this.router.navigate(['players']);
      },
      error: (error) => console.error('Authentication failed', error),
    });
  }
}
