import {
  ChangeDetectorRef,
  Component,
  DestroyRef,
  EventEmitter,
  Input,
  OnChanges,
  OnInit,
  Output,
  SimpleChanges,
  inject,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { switchMap } from 'rxjs';

import { TagsApiService } from '../../../core/api/services/tags-api.service';

export interface TagOption {
  id: string;
  name: string;
  color?: string | null;
}

@Component({
  selector: 'app-tag-input',
  imports: [],
  templateUrl: './tag-input.html',
  styleUrl: './tag-input.css',
})
export class TagInput implements OnInit, OnChanges {
  @Input() selectedTags: TagOption[] = [];
  @Input() editable = false;
  @Input() vacancyId?: string | null;

  @Output() tagSelected = new EventEmitter<TagOption>();
  @Output() tagCreated = new EventEmitter<string>();
  @Output() tagRemoved = new EventEmitter<TagOption>();

  private readonly api = inject(TagsApiService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly cdr = inject(ChangeDetectorRef);

  availableTags: TagOption[] = [];
  currentTags: TagOption[] = [];
  query = '';
  error: string | null = null;

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['selectedTags']) {
      this.currentTags = [...this.selectedTags];
    }
  }

  ngOnInit(): void {
    if (!this.editable || !this.vacancyId) return;

    this.api
      .getTags()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (tags) => this.availableTags = tags,
        error: () => this.error = 'Failed to load tags.',
      });
  }

  get filteredTags(): TagOption[] {
    const search = this.query.trim().toLowerCase();

    if (!search) return [];

    const selectedIds = new Set(
      this.currentTags.map((tag) => tag.id),
    );

    return this.availableTags.filter(
      (tag) =>
        !selectedIds.has(tag.id) &&
        tag.name.toLowerCase().includes(search),
    );
  }

  get canCreate(): boolean {
    const search = this.query.trim().toLowerCase();

    if (!search) return false;

    return !this.availableTags.some(
      (tag) => tag.name.toLowerCase() === search,
    );
  }

  onInput(event: Event): void {
    this.query = (event.target as HTMLInputElement).value;
  }

  selectTag(tag: TagOption): void {
    this.saveTags([...this.currentTags, tag]);
    this.clearInput();
  }

  createTag(): void {
    const name = this.query.trim();

    if (!name || !this.canCreate || !this.vacancyId) return;

    this.error = null;

    this.api.createTag(name)
      .pipe(
        switchMap((tag) => {
          this.availableTags = [...this.availableTags, tag];

          return this.api.setVacancyTags(
            this.vacancyId!,
            [...this.currentTags.map((item) => item.id), tag.id],
          );
        }),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: (tags) => {
          this.currentTags = tags;
          this.cdr.markForCheck();
        },
        error: () => this.error = 'Failed to create or assign tag.',
      });

    this.clearInput();
  }

  removeTag(tag: TagOption): void {
    this.saveTags(
      this.currentTags.filter((item) => item.id !== tag.id),
    );
  }

  onKeydown(event: KeyboardEvent): void {
    if (event.key === 'Escape') {
      this.clearInput();
      return;
    }

    if (event.key !== 'Enter') return;

    event.preventDefault();

    if (this.filteredTags.length > 0) {
      this.selectTag(this.filteredTags[0]);
    } else if (this.canCreate) {
      this.createTag();
    }
  }

  private saveTags(tags: TagOption[]): void {
    if (!this.vacancyId) return;

    this.error = null;

    this.api
      .setVacancyTags(
        this.vacancyId,
        tags.map((tag) => tag.id),
      )
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (savedTags) => {
          this.currentTags = savedTags;
          this.cdr.markForCheck();
        },
        error: () => {
          this.error = 'Failed to save tags.';
          this.cdr.markForCheck();
        },
      });
  }

  private clearInput(): void {
    this.query = '';
  }
}