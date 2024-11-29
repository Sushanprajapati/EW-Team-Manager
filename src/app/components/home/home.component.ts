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

  constructor(private googleDriveService: GoogleDriveService,
              private router: Router) {}

  ngOnInit(): void {}

  // Authenticate user
  authenticate(): void {
    this.googleDriveService.authenticate().subscribe({
      next: () => {
        console.log('Authentication successful');
        this.router.navigate(['players']);
      },
      error: (error) => console.error('Authentication failed', error),
    });
  }

  // Update file content on Google Drive
  updateFileContent(fileId: string, content: string): void {
    this.googleDriveService.updateFile(fileId, content).subscribe({
      next: (response) => {
        console.log('File updated:', response);
      },
      error: (error) => console.error('Error updating file:', error),
    });
  }
}
